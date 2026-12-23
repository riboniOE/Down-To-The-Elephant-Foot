import { Game } from './game';
import { buildCity, type MapData } from './level/city';
import { PRIPYAT } from './level/pripyat';
import mapData from './level/pripyat-map.json';
import { ENDING } from './story';
import { Touch } from './touch';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const menu = $('menu'), play = $<HTMLButtonElement>('play');
const sensitivity = $<HTMLInputElement>('sensitivity'), calm = $<HTMLInputElement>('calm');

let game: Game;
try {
  game = new Game($<HTMLCanvasElement>('view'), buildCity(mapData as MapData, PRIPYAT));
} catch (error) {
  $('message').textContent = 'This browser could not start 3D graphics (WebGL). Try a current Chrome, Safari or Firefox.';
  play.hidden = true;
  throw error;
}

const touch = new Touch(game.input);
const upright = matchMedia('(orientation: portrait)');

let playing = false;
/** Set when the run is over: where the next one begins. */
let next: 'opening' | 'start' | 'checkpoint' | null = null;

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

/** Phones: the whole screen, on its side. iPhones refuse both, and the page then asks for a turn. */
async function fillScreen(): Promise<void> {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as unknown as { lock(to: string): Promise<void> }).lock('landscape');
  } catch { /* Play on in the page. */ }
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
  next = !won && game.world.saved ? 'checkpoint' : won ? 'opening' : 'start';
  playing = false;
  touch.release();
  game.input.enabled = false;
  const w = game.world;
  const minutes = Math.floor(w.time / 60), seconds = String(Math.floor(w.time % 60)).padStart(2, '0');
  setTimeout(() => {
    game.hud.show(false);
    if (won) openMenu('End of chapter I', `${ENDING} Time ${minutes}:${seconds}, ${w.kills} creatures put down, dose ${Math.round(w.suit.rads)}.`, 'Play again');
    else openMenu('You stay in the Zone', w.suit.rads >= 100 ? 'The dose was too high. Do not linger where the counter screams.' : 'Your armour stands empty in the ash.', next === 'checkpoint' ? 'Continue from checkpoint' : 'Try again');
  }, won ? 900 : 2200);
};

play.addEventListener('click', resume);
$('pause').addEventListener('click', pause);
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

// Remembered between visits. Storage can be blocked, which must not stop the game.
const store = {
  get(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, value: string): void { try { localStorage.setItem(key, value); } catch { /* Not remembered. */ } },
};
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
if (import.meta.env.DEV) Object.assign(window, { game, touch });
