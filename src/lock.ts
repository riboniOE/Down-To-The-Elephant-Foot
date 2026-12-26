/** The password screen. Only the published game has it: `vite.config.ts` puts it in the place of `main.ts`, which it opens. */
import door from './door.json';
import { enter, stretch, toBytes, toText, unseal, type Seal } from './door';

const from = JSON.parse(document.getElementById('seal')!.textContent!) as Seal;
const form = document.createElement('form');
form.id = 'lock';
form.innerHTML = '<label for="password">Password</label><input id="password" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" required aria-describedby="refused"><button>Unlock</button><p id="refused" role="alert"></p>';
document.getElementById('episode')!.after(form);
const field = form.querySelector('input')!, button = form.querySelector('button')!, refused = form.querySelector('p')!;

// This device opens by itself next time. What is kept is not the password. Storage can be blocked, which must not stop the game.
const KEPT = 'door';
const kept = (() => { try { return localStorage.getItem(KEPT); } catch { return null; } })();
function keep(key: string | null): void {
  try { if (key) localStorage.setItem(KEPT, key); else localStorage.removeItem(KEPT); } catch { /* Not remembered. */ }
}

async function load(): Promise<Uint8Array<ArrayBuffer>> {
  const answer = await fetch(`${import.meta.env.BASE_URL}${from.file}`);
  if (!answer.ok) throw new Error(`The game answered ${answer.status}`);
  return new Uint8Array(await answer.arrayBuffer());
}
// Fetched while the password is typed. If that fails, it is fetched again after the password.
const early = load().catch(() => null);

function busy(on: boolean): void {
  field.readOnly = button.disabled = on;
  button.textContent = on ? 'Opening' : 'Unlock';
}

async function open(key: Uint8Array<ArrayBuffer>): Promise<boolean> {
  const mine = await enter(key, door);
  if (!mine) return false;
  const code = await unseal(await early ?? await load(), from, mine);
  keep(toText(key));
  form.remove();
  document.body.classList.remove('closed');
  const game = document.createElement('script');
  game.type = 'module';
  game.textContent = code;
  document.body.append(game);
  return true;
}

async function attempt(key: () => Promise<Uint8Array<ArrayBuffer>>, wrong: string): Promise<void> {
  busy(true);
  refused.textContent = '';
  try {
    if (await open(await key())) return;
    keep(null);
    refused.textContent = wrong;
  } catch (error) {
    console.error(error);
    refused.textContent = 'The game could not be loaded. Reload the page and try again.';
  }
  busy(false);
  field.select();
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!button.disabled) void attempt(() => stretch(field.value, door), 'That is not the password.');
});
if (kept) void attempt(async () => toBytes(kept), 'The password has changed.');
else if (matchMedia('(hover: hover)').matches) field.focus();
