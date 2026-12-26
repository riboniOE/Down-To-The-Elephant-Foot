import { WORDS, type Heard } from './radio';
import { Helmet } from './helmet';
import { CITY_STORY, type Line, type Story } from './story';
import { left } from './sim/escape';
import { handy } from './sim/devices';
import { stashAt, wanted, type Holder, type Item } from './sim/loot';
import { KITS } from './sim/suit';
import { aidOf, framing, offer, offered, patience, talking } from './sim/talk';
import { AIMS, options, TALKS } from './story/talks';
import { speaker, told } from './story/names';
import type { Friend } from './sim/friends';
import type { Film } from './sim/act';
import { Compass, Posts } from './sim/compass';
import { switchAt } from './sim/tasks';
import { RULES, type World } from './sim/world';
import { ARMS, WEAPONS } from './sim/weapons';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const MARKS = ['N', '', 'NE', '', 'E', '', 'SE', '', 'S', '', 'SW', '', 'W', '', 'NW', ''];
const PROMPTS = { door: 'Open the door', note: 'Read', climb: 'Climb the ladder', talk: 'Talk', out: 'Climb out', beacon: 'Switch on the listening post', box: 'Put the Omni-Charge to the switch box', switch: '' };

/** What can be searched: its name, and what the use key does with it. */
const HOLDERS: Record<Holder, [name: string, use: string]> = {
  chest: ['Medicine chest', 'Open the medicine chest'], crate: ['Ammo crate', 'Open the crate'], toolbox: ['Toolbox', 'Open the toolbox'],
  cupboard: ['Cupboard', 'Open the cupboard'], locker: ['Locker', 'Open the locker'], case: ['Weapon case', 'Open the weapon case'],
  person: ['Bag of the dead', 'Search the body'], creature: ['Dead creature', 'Search the creature'], volot: ['Dead Volot', 'Search the Volot'],
  drawers: ['Chest of drawers', 'Open the drawers'], fridge: ['Fridge', 'Open the fridge'], wardrobe: ['Wardrobe', 'Open the wardrobe'], suitcase: ['Suitcase', 'Open the suitcase'],
  car: ['Car', 'Search the car'], bus: ['Bus', 'Search the bus'], truck: ['Truck', 'Search the truck'], engine: ['Fire engine', 'Search the fire engine'], wagon: ['Goods wagon', 'Search the wagon'], boat: ['Tackle box', 'Search the boat'],
  armour: ['Broken armour', 'Search the broken armour'], picnic: ['What was left behind', 'Search the picnic'],
  tin: ['For clean boots, from Flat 38', 'Open the biscuit tin'],
};
/** What can be in there: its name, and what it does. */
const CONTENTS: Record<Item, [name: string, effect: string]> = {
  medkit: ['Medkit', `Used below ${KITS.below} health`], iodine: ['Iodine', 'Lowers radiation'], power: ['Power cell', '+60 power'],
  rounds: ['Pistol magazine', `+${ARMS.eagle.box}`], ammo: ['Nails', `+${ARMS.gvozd.box}`], scrap: ['Scrap shells', `+${ARMS.kuvalda.box}`], charge: ['Charge', `+${ARMS.groza.box}`], jars: ['Jars', `+${ARMS.samovar.box}`],
  gvozd: [ARMS.gvozd.name, 'Weapon'], kuvalda: [ARMS.kuvalda.name, 'Weapon'], groza: [ARMS.groza.name, 'Weapon'], samovar: [ARMS.samovar.name, 'Weapon'], skatert: ['Something like a cloth', 'Weapon'],
  shield: ['Field coil', '+100 protection'],
};

/** The readouts inside the helmet. */
export class Hud {
  readonly helmet = new Helmet();
  /** How many medkits are shown. */
  private kits = -1;
  private readonly root = $('hud');
  private readonly marks: HTMLElement[];
  private readonly echo: HTMLElement[];
  private readonly belt: HTMLElement[];
  private readonly lines: Line[] = [];
  private current: Line | null = null;
  private readonly kept = new Set<Line>();
  private shown = 0;
  private hold = 0;
  /** Letters that arrive in a second. */
  private pace = 42;
  private toastTime = 0;
  private hitTime = 0;
  /** How badly an anomaly disturbs the readouts just now, and seconds until they look different again. */
  private torn = 0;
  private tick = 0;
  /** Numbers that show nonsense for the moment. */
  private lies: HTMLElement[] = [];
  private readonly blocks = [...this.root.querySelectorAll<HTMLElement>('.panel, .top, .crosshair')];
  private readonly numbers = ['healthNumber', 'shieldNumber', 'powerNumber', 'doseNumber', 'magazine'].map((id) => $(id));
  private readonly compass = new Compass();
  private readonly posts = new Posts();
  /** The numbers of the listening posts in the compass, and the lists of those that are not ahead. */
  private readonly numbered: HTMLElement[];
  /** Red dots for what the Deadringer hears. */
  private readonly contacts: HTMLElement[];
  calm = false;
  story: Story = CITY_STORY;
  /** Those of the six whose names have been told. */
  readonly known = new Set<Friend>();
  /** Called when that changes. */
  onKnown: () => void = () => {};
  /** What stands above the line on the screen. */
  private above = '';
  /** Called when a line begins. Returns how many seconds it takes to say it, or 0 if nobody does. */
  onLine: (line: Line) => number = () => 0;
  /** Called when whoever is speaking has to stop. */
  onQuiet: () => void = () => {};
  /** Whether somebody is still speaking. */
  isSpeaking: () => boolean = () => false;
  /** Whether the line on the screen is also said. Then nobody interrupts it, whatever comes. */
  private spoken = false;

  constructor() {
    this.marks = MARKS.map((m) => {
      const s = document.createElement('span');
      s.textContent = m || '|';
      if (!m) s.style.opacity = '.4';
      $('strip').append(s);
      return s;
    });
    this.belt = WEAPONS.map((_, i) => {
      const b = document.createElement('i');
      b.textContent = String(i + 1);
      $('belt').append(b);
      return b;
    });
    this.contacts = Array.from({ length: 12 }, () => { const i = document.createElement('i'); i.className = 'contact'; $('strip').after(i); return i; });
    this.numbered = Array.from({ length: 7 }, (_, i) => { const b = document.createElement('i'); b.className = 'post'; b.textContent = String(i + 1); $('strip').after(b); return b; });
    this.echo = Array.from({ length: 8 }, () => {
      const i = document.createElement('i');
      $('echo').append(i);
      return i;
    });
  }

  /** One word for each weapon, for places with little room. */
  private static short(id: (typeof WEAPONS)[number]): string { return id === 'eagle' ? 'Eagle' : ARMS[id].name.split(' ')[0]; }

  show(on: boolean): void { this.root.hidden = !on; }
  /** Urgent lines, such as warnings, go ahead of whatever is still waiting. */
  say(lines: Line[], urgent = false): void {
    if (urgent) { this.lines.unshift(...lines); this.hurry(); }
    else this.lines.push(...lines);
  }
  /** Says one thing at once, and drops it if it is being said already. */
  answer(line: Line): void {
    if (this.current?.text === line.text || this.lines.some((l) => l.text === line.text)) return;
    // Whoever is asked something breaks off and answers. Everybody else finishes first.
    if (this.current && this.spoken && this.current.who === line.who) this.current = null, this.onQuiet();
    else if (this.current && !this.spoken) this.hold = 0, this.shown = this.current.text.length;
    this.lines.unshift(line);
  }
  /** Says this now, or as soon as whoever is speaking has finished. */
  cut(lines: Line[]): void { this.lines.unshift(...lines); if (!this.spoken) this.current = null; }
  /** The next thing in a talk. The player has asked for it, so whoever is speaking breaks off. */
  converse(lines: Line[]): void {
    if (this.current && this.spoken) this.onQuiet();
    this.current = null;
    this.spoken = false;
    this.lines.splice(0, Infinity, ...lines);
  }
  /** Drops lines still waiting, for when events have overtaken them. */
  hush(): void { this.lines.splice(0, Infinity, ...this.lines.filter((l) => this.kept.has(l))); if (!this.current || !this.kept.has(this.current)) this.hurry(); }
  /** These lines are to be heard to the end, and not even events drop them. */
  keep(lines: Line[]): void { for (const l of lines) this.kept.add(l); }
  /** Whether some of these lines, or of all that are kept, have not been said to the end. */
  telling(of?: Line[]): boolean { return [this.current, ...this.lines].some((l) => !!l && this.kept.has(l) && (!of || of.includes(l))); }
  /** Drops these lines if they are still waiting. */
  forget(...texts: string[]): void { for (let i = this.lines.length; i--;) if (texts.includes(this.lines[i].text)) this.lines.splice(i, 1); }
  /** A line that is only written makes room for the next one soon. */
  private hurry(): void { if (!this.spoken) this.hold = Math.min(this.hold, 0.8); }
  toast(text: string, seconds = 2.4): void { $('toast').textContent = text; this.toastTime = seconds; }
  hit(): void { this.hitTime = 0.12; }

  /** `finish` lets the last line of a chapter be said to its end. */
  reset(finish = false): void { this.lines.length = 0; this.kept.clear(); this.current = null; this.spoken = false; if (!finish) this.onQuiet(); this.toastTime = 0; this.film(null, 0); }

  /** Colours and words over the whole picture. `tint` is the light that comes from behind. */
  film(f: Film | null, tint: number): void {
    const box = $('film'), [gold, white, black] = box.children as unknown as HTMLElement[];
    gold.style.opacity = String(Math.max(tint, f?.gold ?? 0));
    white.style.opacity = String(f?.white ?? 0);
    black.style.opacity = String(f?.black ?? 0);
    box.classList.toggle('white', (f?.white ?? 0) > 0.5);
    for (const [id, text] of [['filmText', f?.text ?? ''], ['filmBig', f?.big ?? '']]) { const p = $(id); if (text) p.textContent = text; p.classList.toggle('on', !!text); }
    document.body.classList.toggle('filming', !!f);
  }
  /** Black, behind the menu at the very end. */
  curtain(): void { this.film({ time: 0, white: 0, gold: 0, black: 1, text: '', big: '' }, 0); }

  /** Abilities in place of weapons. They use the same three buttons. */
  private abilities(w: World): void {
    const { act } = w, { body } = document, powers = act?.powers ?? [];
    body.classList.toggle('acting', !!act);
    body.classList.toggle('changed', !!act?.changed);
    body.classList.toggle('bare', !!act && !powers.length);
    $('powers').hidden = !powers.length;
    for (const [key, name] of [['fire', framing(w) ? 'Photo' : 'Fire'], ['bolt', 'Bolt'], ['reload', 'Reload']]) {
      const p = powers.find((o) => o.key === key), b = $(key), text = p?.name ?? name;
      if (b.textContent !== text) b.textContent = text;
      b.classList.toggle('on', !!p?.on);
      if (p) b.style.setProperty('--k', p.ready.toFixed(2));
    }
    powers.forEach((p, i) => {
      const row = ($('powers').children[i] ?? $('powers').appendChild(document.createElement('div'))) as HTMLElement, text = `${p.letter ?? { fire: 'Click', bolt: 'Q', reload: 'R' }[p.key]}  ${p.name}`;
      if (row.textContent !== text) row.textContent = text;
      row.className = p.on ? 'on' : p.ready >= 1 ? 'ready' : '';
      row.style.setProperty('--k', p.ready.toFixed(2));
    });
  }

  /** The picture cannot be taken like this, and the frame says why. */
  nudge(): void { $('lens').animate([{ color: '#1a1208', background: '#ffb347' }, { color: '#1a1208', background: '#ffb347', offset: 0.6 }, {}], { duration: 1100, pseudoElement: '::before' }); }

  /** What there is to do for one of the six. */
  private aim(w: World): string | null { const a = aidOf(w); return a && AIMS[a.step](Math.ceil(a.left), framing(w)); }

  /** Whether anybody is speaking, or about to. */
  get voiced(): boolean { return !!this.current || this.lines.length > 0; }

  /** What is in the thing that is open. The number keys take one, and a thumb does it too. */
  private loot(w: World): void {
    const box = $('loot'), open = w.open, [title, list, all] = box.children;
    box.hidden = !open;
    document.body.classList.toggle('looting', !!open);
    if (!open) return;
    title.textContent = HOLDERS[open.kind][0];
    all.textContent = `E  ${$('use').textContent}`;
    while (list.children.length < open.loot!.length) {
      const b = document.createElement('button');
      b.dataset.key = `Digit${list.children.length + 1}`;
      b.append(...['b', 'span', 'small'].map((tag) => document.createElement(tag)));
      b.firstElementChild!.textContent = String(list.children.length + 1);
      list.append(b);
    }
    [...list.children].forEach((el, i) => {
      const b = el as HTMLElement, item = open.loot![i];
      b.hidden = !item;
      if (!item) return;
      const use = wanted(w, item), [name, effect] = CONTENTS[item];
      b.classList.toggle('useless', !use);
      b.children[1].textContent = name;
      b.children[2].textContent = use ? effect : item === 'medkit' ? `You carry ${KITS.most}` : 'Not needed now';
    });
  }

  /** What Sapper could say. The keys 1 to 3 choose, and a thumb does it too. */
  private talk(w: World): void {
    const m = talking(w), box = $('talk');
    const can: { option: string; helps?: boolean; fights?: boolean }[] = m ? options(m.kind as Friend, offered(w, m)) : w.answers.map((option) => ({ option }));
    box.hidden = !can.length;
    box.style.setProperty('--left', String(m ? patience(m) : w.question ? w.question.left / RULES.answer[1] : 0));
    // Whoever has moved away from the birch has his hands free again.
    document.body.classList.toggle('talking', can.length > 0);
    if (!can.length) return;
    [...box.children].forEach((el, i) => {
      const b = el as HTMLElement, text = b.lastElementChild!, o = can[i];
      b.hidden = !o;
      if (!o) return;
      if (text.textContent !== o.option) text.textContent = o.option;
      b.classList.toggle('help', !!o.helps);
      b.classList.toggle('fight', !!o.fights);
    });
  }

  update(w: World, dt: number): void {
    const bar = (id: string, value: number, low: boolean) => {
      const el = $(id);
      (el.firstElementChild as HTMLElement).style.width = `${value}%`;
      el.classList.toggle('low', low);
      if (!this.lies.includes($(`${id}Number`))) $(`${id}Number`).textContent = String(Math.ceil(value));
    };
    bar('health', w.suit.health, w.suit.health < 30);
    ($('health').lastElementChild as HTMLElement).style.width = `${100 - w.suit.maxHealth}%`;
    if (this.kits !== w.suit.kits) {
      this.kits = w.suit.kits;
      [...$('kits').children].forEach((el, i) => el.classList.toggle('on', i < this.kits));
      $('kitsNumber').textContent = String(this.kits);
    }
    $('shieldRow').hidden = w.suit.shield <= 0;
    bar('shield', w.suit.shield, false);
    bar('power', w.suit.power, w.suit.power < RULES.battery.low);
    $('power').classList.toggle('charging', w.charging);
    $('power').classList.toggle('calm', this.calm);
    bar('dose', w.suit.rads, w.suit.rads > 70);
    if (!this.lies.includes($('magazine'))) $('magazine').textContent = w.reloading > 0 ? '--' : String(w.magazine);
    $('reserve').textContent = w.weapon === 'skatert' ? ' / ∞' : ` / ${w.reserve}`;
    $('gun').textContent = ARMS[w.weapon].name;
    const owned = WEAPONS.filter((id) => w.arms[id].owned), next = w.nextWeapon;
    $('belt').hidden = owned.length < 2;
    WEAPONS.forEach((id, i) => {
      const { owned: has, magazine, reserve } = w.arms[id], b = this.belt[i];
      b.hidden = !has;
      b.classList.toggle('on', id === w.weapon);
      b.classList.toggle('empty', !(magazine + reserve));
    });
    $('lamp').classList.toggle('lit', w.lamp);
    $('lamp').setAttribute('aria-pressed', String(w.lamp));
    $('swap').hidden = !next;
    if (next) $('swap').lastElementChild!.textContent = Hud.short(next);
    const { goal: end } = w, up = (end.y ?? w.y) - w.y, above = w.distance(end) < 90 && Math.abs(up) > 2.2;
    $('objective').textContent = this.aim(w) ?? this.story.objective(w) + (above ? (up > 0 ? ' (upstairs)' : ' (downstairs)') : '');
    const aid = aidOf(w), prompt = w.usable === 'friend' ? (offer(w) === 'talk' ? 'Talk' : TALKS[aid!.kind].use[aid!.step] ?? '') : w.usable === 'act' ? w.act!.prompt : w.usable === 'switch' ? switchAt(w)!.prompt : w.usable === 'out' && this.story.out ? this.story.out : w.usable === 'door' && this.story.door ? this.story.door : w.usable === 'beacon' && this.story.beacon ? this.story.beacon.prompt : w.usable === 'artefact' ? this.story.artefact.prompt : w.usable === 'give' ? this.story.choice!.give : w.usable === 'device' ? handy(w)?.prompt ?? '' : w.usable === 'stash' ? (w.open ? (w.open.loot!.some((item) => wanted(w, item)) ? 'Take all' : 'Close') : HOLDERS[stashAt(w)!.kind][1]) : w.usable ? PROMPTS[w.usable] : '';
    const other = w.usable === 'give' ? this.story.choice!.keep : '';
    const lens = framing(w);
    $('prompt').textContent = lens || w.open ? '' : prompt && `E  ${prompt}${other && `      K  ${other}`}`;
    $('keep').textContent = other;
    $('keep').hidden = !other;
    $('use').textContent = prompt;
    // The big button takes the picture, too.
    $('use').hidden = !prompt || !!lens;
    document.body.classList.toggle('snapping', !!lens);

    $('lens').hidden = !lens;
    $('lens').classList.toggle('good', lens === 'good');
    if (lens) $('lens').dataset.hint = (lens === 'good' && !document.body.classList.contains('touch') ? 'Click: ' : '') + this.aim(w);
    this.talk(w);
    this.loot(w);
    $('height').hidden = !w.level.inside;
    if (w.level.inside) $('depth').textContent = `${w.mark < -0.05 ? '−' : '+'}${Math.abs(w.mark).toFixed(1)} m`;

    const width = $('strip').parentElement!.clientWidth;
    // Yaw grows to the left, compass bearings grow to the right.
    const along = (angle: number) => (angle / Math.PI) * width * 1.1;
    const offset = (bearing: number) => along(Math.atan2(Math.sin(bearing + w.yaw), Math.cos(bearing + w.yaw)));
    this.marks.forEach((m, i) => { m.style.transform = `translateX(calc(${offset((i / 16) * Math.PI * 2 - (w.level.source.turned ?? 0))}px - 50%))`; });
    this.compass.update(w, dt);
    const goal = along(this.compass.offset(w.yaw));
    $('goal').style.transform = `translateX(${Math.max(-width / 2 + 60, Math.min(width / 2 - 60, goal))}px) rotate(45deg)`;

    const choices = this.posts.update(w, w.yaw, along(1), dt), first = choices[0]?.n, quiet = !w.awake;
    $('goal').hidden = !!choices.length;
    $('strip').parentElement!.classList.toggle('numbers', !!choices.length && !quiet);
    this.numbered.forEach((el, i) => {
      const m = choices.find((c) => c.n === i + 1);
      el.hidden = !m || !!m.side || quiet;
      if (!m) return;
      el.style.transform = `translateX(calc(${m.x.toFixed(1)}px - 50%))`;
      el.dataset.floor = m.floor;
      el.classList.toggle('next', m.n === first);
    });
    for (const [id, side] of [['postsLeft', -1], ['postsRight', 1]] as const) {
      const all = quiet ? [] : choices.filter((c) => c.side === side).map((c) => c.n), text = !all.length ? '' : side < 0 ? `‹ ${all.join(' ')}` : `${all.join(' ')} ›`;
      if ($(id).textContent !== text) $(id).textContent = text;
    }

    // Whatever is behind the player waits at the end of the strip.
    const heard = w.contacts;
    this.contacts.forEach((el, i) => {
      const m = heard[i];
      el.hidden = !m;
      if (!m) return;
      const at = Math.max(-width / 2 + 60, Math.min(width / 2 - 60, offset(Math.atan2(m.x - w.x, -(m.z - w.z)))));
      el.style.transform = `translateX(${at}px) scale(${(1.25 - 0.65 * Math.min(1, w.distance(m) / RULES.hears)).toFixed(2)})`;
      el.classList.toggle('awake', m.state !== 'idle' && !m.mood);
    });

    // Outside the town, and while something is worth a look, the dot has nothing to say.
    $('goal').classList.toggle('asleep', quiet || w.gaze);

    const near = w.artefact.taken ? 8 : Math.round(8 * Math.max(0, 1 - w.distance(w.artefact) / 70));
    this.echo.forEach((el, i) => el.classList.toggle('on', i < near));

    // The readouts jump about in strong interference.
    const n = this.calm ? 0 : w.interference;
    this.root.style.transform = n > 0.3 && Math.random() < n * 0.35
      ? `translate(${(Math.random() - 0.5) * 9 * n}px, ${(Math.random() - 0.5) * 6 * n}px)` : '';
    this.root.style.opacity = String(1 - (n > 0.5 && Math.random() < 0.08 ? 0.45 : 0));
    this.disturb(w.unrest, dt);

    const { night } = w, dark = w.dark, alarm = $('alarm');
    alarm.classList.toggle('on', !!night && night.phase !== 'day');
    if (night && night.phase !== 'day') {
      alarm.classList.toggle('burning', w.burning);
      alarm.classList.toggle('safe', w.shaded);
      const plan = w.level.source.night!;
      // The button was pressed at 01:23:40, and the reactor blew up a few seconds later.
      const second = dark ? Math.min(58, 48 + plan.dark - night.timer) : 40 + (1 - night.timer / plan.siren) * 8;
      alarm.firstElementChild!.textContent = `01:23:${Math.floor(Number.isFinite(night.timer) ? second : 58)}`;
      alarm.lastElementChild!.textContent = w.burning ? 'In the light: get into the shadow' : w.shaded && this.story.night && w.reached !== 5 ? this.story.night.safe : w.shaded ? 'In the shadow: stay here' : 'Hide from the reactor';
    }
    const count = w.escape && left(w.escape);
    if (w.escape) {
      alarm.classList.toggle('on', count !== null);
      alarm.classList.toggle('burning', count !== null && count < 10);
      if (count !== null) {
        alarm.firstElementChild!.textContent = `0:${String(Math.ceil(count)).padStart(2, '0')}`;
        alarm.lastElementChild!.textContent = 'Run to the factory gate';
      }
    }
    const blind = $('blind');
    blind.style.opacity = String(Math.min(this.calm ? 0.8 : 1, w.blinded / 1.1));
    blind.classList.toggle('calm', this.calm);
    this.abilities(w);
    if (w.act) {
      const { sign } = w.act;
      alarm.classList.toggle('on', !!sign);
      alarm.classList.toggle('burning', !!sign?.hot);
      alarm.classList.toggle('safe', !!sign && !sign.hot);
      if (sign) { alarm.firstElementChild!.textContent = sign.time; alarm.lastElementChild!.textContent = sign.text; }
    } else if (!night && !w.escape) alarm.classList.remove('on');
    this.toastTime -= dt;
    $('toast').classList.toggle('on', this.toastTime > 0);
    this.hitTime -= dt;
    $('crosshair').classList.toggle('hit', this.hitTime > 0);
    this.updateRadio(w, dt);
  }

  /** Near an anomaly the readouts come apart: colours split, blocks slip sideways, numbers lie. `k` is 0 to 1. */
  private disturb(k: number, dt: number): void {
    // Quick to come, and a little slower to go.
    this.torn += (k - this.torn) * Math.min(1, dt * (k > this.torn ? 6 : 3));
    const t = this.torn < 0.04 ? 0 : this.torn, still = this.calm ? 0.25 : 1;
    if (!t && !this.root.classList.contains('torn')) return;
    this.root.classList.toggle('torn', t > 0);
    this.root.style.setProperty('--torn', (t * still).toFixed(2));
    if ((this.tick -= dt) > 0) return;
    // Not on every frame, or it would only look blurred.
    this.tick = 0.05 + Math.random() * 0.09;
    this.root.style.setProperty('--slip', `${Math.round(Math.random() * 200)}px`);
    for (const el of this.blocks) {
      const off = t > 0 && Math.random() < t * 0.75 * still, by = (Math.random() - 0.5) * 46 * t;
      el.style.translate = off ? `${by.toFixed(0)}px ${((Math.random() - 0.5) * 8 * t).toFixed(0)}px` : '';
      const cut = Math.random() * 70;
      // Now and then only a strip of a block is left.
      el.style.clipPath = off && t > 0.45 && Math.random() < 0.3 ? `inset(${cut.toFixed(0)}% 0 ${(70 - cut).toFixed(0)}% 0)` : '';
    }
    this.lies = t > 0.2 && !this.calm ? this.numbers.filter(() => Math.random() < t * 0.6) : [];
    for (const el of this.lies) el.textContent = String(Math.floor(Math.random() * 100));
  }

  /** What the receiver of the suit picks up. The needle trembles until the station is found. */
  tune(heard: Heard | null, time: number): void {
    const box = $('tuner'), [dial, scale, ru, en] = box.children as unknown as HTMLElement[], put = (el: HTMLElement, text: string) => { if (el.textContent !== text) el.textContent = text; };
    box.classList.toggle('on', !!heard && heard.strength > 0.06);
    if (!heard) return;
    const { strength: s, cue, quiet } = heard, off = 1 - s, stray = this.calm ? 0 : Math.sin(time * 13) * 0.5 + Math.sin(time * 31) * 0.5;
    put(dial, `${heard.dial}  ${quiet ? 'no signal' : s < WORDS ? 'weak signal' : 'translating'}`);
    scale.style.setProperty('--at', Math.max(0.01, Math.min(0.99, 0.62 - off * 0.5 + stray * 0.02 * (0.15 + off))).toFixed(3));
    put(ru, cue?.ru ?? '');
    put(en, cue?.en ?? '');
  }

  private updateRadio(w: World, dt: number): void {
    const box = $('radio');
    if (!this.current) {
      const next = this.lines.shift();
      if (!next) { box.classList.remove('on'); return; }
      this.current = next;
      this.above = speaker(next, this.known);
      const names = told(next).filter((kind) => !this.known.has(kind));
      if (names.length) { for (const kind of names) this.known.add(kind); this.onKnown(); }
      this.shown = 0;
      this.pace = next.for ? Math.max(42, next.text.length / (next.for * 0.55)) : 42;
      this.hold = next.for ? next.for - next.text.length / this.pace : 1.8 + next.text.length * 0.035;
      const spoken = this.onLine(next);
      this.spoken = spoken > 0;
      if (spoken) this.hold = Math.max(next.for ?? 0, spoken + 0.15) - next.text.length / this.pace;
    }
    const { who, text, clear } = this.current;
    this.shown = Math.min(text.length, this.shown + dt * this.pace);
    let visible = text.slice(0, Math.floor(this.shown));
    // Interference eats letters while a line arrives; the finished line is always readable.
    if (this.shown < text.length && w.interference > 0.25 && who === 'VERA' && !clear) {
      visible = visible.replace(/[a-z]/g, (c) => (Math.random() < w.interference * 0.25 ? '░' : c));
    }
    box.firstElementChild!.textContent = this.above;
    box.lastElementChild!.textContent = visible;
    box.classList.add('on');
    if (this.shown < text.length || (this.hold -= dt) > 0) return;
    // The voice may have begun a little late. After two seconds something must have gone wrong with it.
    if (this.spoken && this.isSpeaking() && this.hold > -2) return;
    this.current = null;
    this.spoken = false;
  }
}
