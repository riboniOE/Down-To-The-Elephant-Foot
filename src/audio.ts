import { Music } from './music';
import { Recordings } from './recordings';
import { FLAME, type AnomalyKind } from './sim/anomalies';
import type { WeaponId } from './sim/weapons';
type P = { x: number; z: number };
/** How loud the recorded wind blows under the open sky. */
const WIND = 0.24;
/** The same for the recorded weapons and creatures. */
const GUN = 1.35, BEAST = 0.8;
/** How loud the hero's own steps are. */
const LOUD = 1.5;

/** The sounds that creatures make. */
type Cry = 'breath' | 'chitter' | 'giggle' | 'roarAt' | 'alert' | 'growl' | 'howl' | 'bark' | 'yelp' | 'wail' | 'creak' | 'screech' | 'flap' | 'stomp' | 'gurgle' | 'monsterHurt' | 'monsterDead' | 'spit' | 'fizz';

/**
 * Weapons, creatures and the wind are recordings (`recordings.ts`), and everything else is synthesised here. Whatever has a
 * recording is synthesised too, as long as the recording is not loaded. The voices are in `voices.ts`, the music in `music.ts`.
 */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private hiss!: GainNode;
  private noise!: AudioBuffer;
  private air: { chop: AudioParam; slap: AudioParam; turbine: AudioParam; rush: AudioParam } | null = null;
  private fire: { filter: BiquadFilterNode; gain: GainNode } | null = null;
  private nextClick = 0;
  private ear = { x: 0, z: 0, yaw: 0 };
  muted = false;
  private recordings: Recordings | null = null;
  readonly music = new Music(this);
  /** Where the music comes in. It steps back together with the rest of the world. */
  get output(): GainNode | null { return this.ctx && this.master; }
  /** Between walls the wind is far away, and a shot comes back from them. */
  indoors = false;
  private echo!: GainNode;
  private breeze!: GainNode;
  private nextFar = 0;
  get context(): AudioContext | null { return this.ctx; }
  /** Where everything but the voices comes in. */
  get bus(): GainNode | null { return this.ctx && this.master; }
  /** Where the voices come in. They stay as loud as they are when everything else falls silent. */
  speech: GainNode | null = null;

  /** Browsers only allow sound after a click or a key press. */
  start(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.gain.value = this.level;
    const squash = ctx.createDynamicsCompressor();
    this.master.connect(squash).connect(ctx.destination);
    this.speech = ctx.createGain();
    this.speech.gain.value = this.muted ? 0 : 1;
    this.speech.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.echo = ctx.createGain();
    this.echo.gain.value = 0;
    this.echo.connect(this.room(ctx)).connect(this.master);

    // Wind, which the recorded one takes over from once it is there.
    this.breeze = ctx.createGain();
    this.breeze.connect(this.master);
    const wind = this.loop('bandpass', 260, 0.8, 0.12);
    wind.gain.disconnect();
    wind.gain.connect(this.breeze);
    this.wobble(wind.filter.frequency, 0.07, 130);
    this.wobble(wind.gain.gain, 0.11, 0.05);
    // Radio static, turned up by interference.
    this.hiss = this.loop('highpass', 1800, 0.5, 0).gain;
    this.recordings = new Recordings(ctx);
    this.nextFar = ctx.currentTime + 20;
    void this.recordings.load().then(() => this.blow(ctx, wind.gain));
    void this.music.load();
  }

  /** The recorded wind. Its last second is its first one again. */
  private async blow(ctx: AudioContext, before: GainNode): Promise<void> {
    const take = await this.recordings!.take('wind');
    if (!take) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = take.buffer; s.loop = true; s.loopStart = 0.5; s.loopEnd = 18.5;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(WIND, t + 4);
    s.connect(g).connect(this.breeze);
    s.start(t, 0.5);
    before.gain.setTargetAtTime(0, t, 1.5);
    setTimeout(() => before.disconnect(), 9000);
  }

  /** How a bare hall answers: noise that dies away and loses its bright part first. */
  private room(ctx: AudioContext): ConvolverNode {
    const { sampleRate: rate } = ctx, answer = ctx.createBuffer(2, rate * 1.5, rate), hall = ctx.createConvolver();
    for (let c = 0; c < 2; c++) {
      const data = answer.getChannelData(c);
      for (let i = Math.floor(rate * 0.012), low = 0; i < data.length; i++) {
        const t = i / rate;
        low += (Math.random() * 2 - 1 - low) * (0.08 + 0.5 * Math.exp(-t * 5));
        data[i] = low * Math.exp(-t * 4.2);
      }
    }
    hall.buffer = answer;
    return hall;
  }

  pause(): void { void this.ctx?.suspend(); }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.03);
    this.speech!.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.03);
  }

  private ducked = false;
  private get level(): number { return this.muted ? 0 : this.silent ? 0.05 : this.ducked ? 0.33 : 0.6; }
  /** The world steps back a little while somebody speaks. */
  duck(on: boolean): void {
    if (on === this.ducked || !this.ctx) return;
    this.ducked = on;
    this.master.gain.setTargetAtTime(this.level, this.ctx.currentTime, on ? 0.08 : 0.3);
  }

  /** Something near plays music of its own, such as a radio, and the song makes room for it. 0 is far away, 1 right beside it. */
  yield(near: number): void { this.music.near = near; }

  /** Everything falls silent, as long as the choice is open. */
  private silent = false;
  silence(on: boolean): void {
    if (on === this.silent || !this.ctx) return;
    this.silent = on;
    this.master.gain.setTargetAtTime(this.level, this.ctx.currentTime, on ? 0.9 : 0.1);
  }

  private loop(type: BiquadFilterType, freq: number, q: number, level: number) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    s.buffer = this.noise; s.loop = true;
    filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    gain.gain.value = level;
    s.connect(filter).connect(gain).connect(this.master);
    s.start();
    return { filter, gain };
  }

  private wobble(param: AudioParam, rate: number, depth: number): void {
    const o = this.ctx!.createOscillator(), g = this.ctx!.createGain();
    o.frequency.value = rate; g.gain.value = depth;
    o.connect(g).connect(param);
    o.start();
  }

  /** With the Deadringer the cries of creatures carry farther, are clearer, and tell better where they come from. */
  keen = false;
  private crying = false;
  cry(what: Cry, at: P, kind?: string): void {
    this.crying = this.keen;
    this[what](at, kind);
    this.crying = false;
  }

  /** Volume and left-right position of something in the world. */
  private out(at: P | undefined, level: number, recorded = false): AudioNode {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    if (recorded && this.indoors) g.connect(this.echo);
    if (!at) { g.gain.value = level; g.connect(this.master); return g; }
    const dx = at.x - this.ear.x, dz = at.z - this.ear.z, d = Math.hypot(dx, dz);
    g.gain.value = this.crying ? level * 1.3 / (1 + d * d * 0.003) : level / (1 + d * d * 0.012);
    const pan = ctx.createStereoPanner();
    pan.pan.value = d < 0.5 ? 0 : ((dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / d) * (this.crying ? 1 : 0.8);
    if (this.crying) {
      const clear = ctx.createBiquadFilter();
      clear.type = 'highshelf'; clear.frequency.value = 900; clear.gain.value = 6;
      g.connect(clear).connect(pan).connect(this.master);
    } else g.connect(pan).connect(this.master);
    return g;
  }

  /** Plays a recording, each time a little higher or lower. Returns false if there is none, or not yet. */
  private play(name: string, level: number, at?: P, delay = 0, vary = 0.04): boolean {
    const ctx = this.ctx, take = this.recordings?.take(name);
    if (!ctx || !take) return false;
    const due = ctx.currentTime + delay, out = this.out(at, level, true);
    void take.then((ready) => {
      // What comes late belongs to nothing any more.
      if (!ready || ctx.currentTime > due + 0.3) return;
      const s = ctx.createBufferSource();
      s.buffer = ready.buffer;
      s.playbackRate.value = 1 + (Math.random() * 2 - 1) * vary;
      s.connect(out);
      s.start(due, ready.start);
    });
    return true;
  }

  private tone(type: OscillatorType, from: number, to: number, time: number, level: number, at?: P, delay = 0): void {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), e = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + time);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(1, t + 0.005);
    e.gain.exponentialRampToValueAtTime(0.001, t + time);
    o.connect(e).connect(this.out(at, level));
    o.start(t); o.stop(t + time);
  }

  private burst(type: BiquadFilterType, from: number, to: number, time: number, level: number, at?: P, delay = 0, q = 1): void {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), e = ctx.createGain();
    s.buffer = this.noise;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + time);
    e.gain.setValueAtTime(1, t);
    e.gain.exponentialRampToValueAtTime(0.001, t + time);
    s.connect(f).connect(e).connect(this.out(at, level));
    s.start(t, Math.random()); s.stop(t + time);
  }

  update(ear: { x: number; z: number; yaw: number }, dose: number, interference: number): void {
    this.ear = ear;
    const ctx = this.ctx; if (!ctx) return;
    this.hiss.gain.setTargetAtTime(interference * interference * 0.13, ctx.currentTime, 0.08);
    this.breeze.gain.setTargetAtTime(this.indoors ? 0.22 : 1, ctx.currentTime, 0.8);
    this.echo.gain.setTargetAtTime(this.indoors ? 0.5 : 0, ctx.currentTime, 0.2);
    if (ctx.currentTime > this.nextFar) {
      this.nextFar = ctx.currentTime + 22 + Math.random() * 38;
      const way = Math.random() * 6.3, at = { x: ear.x + Math.cos(way) * 12, z: ear.z + Math.sin(way) * 12 };
      this.play(this.indoors || Math.random() < 0.5 ? 'metal' : 'gust', this.indoors ? 0.7 : 1, at, 0, 0.1);
    }
    // A Geiger counter clicks at random, more often in a stronger field.
    const rate = 0.35 + dose * 9;
    while (this.nextClick < ctx.currentTime + 0.05) {
      if (this.nextClick < ctx.currentTime - 0.1) this.nextClick = ctx.currentTime;
      const delay = Math.max(0, this.nextClick - ctx.currentTime);
      this.tone('square', 2100, 900, 0.012, 0.1, undefined, delay);
      this.nextClick += -Math.log(1 - Math.random()) / rate;
    }
  }

  /** Rotor blades and rushing air during the opening, both 0 to 1. */
  flight(rotor: number, wind: number): void {
    const ctx = this.ctx; if (!ctx) return;
    if (!this.air) {
      if (!rotor && !wind) return;
      const chop = this.loop('lowpass', 230, 1.5, 0), slap = this.loop('bandpass', 520, 0.7, 0), turbine = this.loop('bandpass', 2400, 14, 0), rush = this.loop('bandpass', 900, 0.6, 0);
      // The blades cut the noise into beats. The low ones are felt, and the slap above them is what small speakers can play.
      const beat = ctx.createGain(), o = ctx.createOscillator(), depth = ctx.createGain();
      beat.gain.value = 0.5; o.type = 'sawtooth'; o.frequency.value = 12.5; depth.gain.value = 0.5;
      o.connect(depth).connect(beat.gain);
      o.start();
      for (const { gain } of [chop, slap]) { gain.disconnect(); gain.connect(beat); }
      beat.connect(this.master);
      this.air = { chop: chop.gain.gain, slap: slap.gain.gain, turbine: turbine.gain.gain, rush: rush.gain.gain };
    }
    const to = (p: AudioParam, level: number) => p.setTargetAtTime(level, ctx.currentTime, 0.06);
    // The world steps back for a voice, but an engine this near does not go away.
    const near = this.ducked ? 1.25 : 1;
    to(this.air.chop, Math.sqrt(rotor) * 2.6 * near);
    to(this.air.slap, Math.sqrt(rotor) * 1.3 * near);
    to(this.air.turbine, rotor * 0.4 * near);
    to(this.air.rush, wind * wind * 0.7);
  }
  jolt(): void { this.burst('lowpass', 500, 60, 0.6, 0.9); [0, 0.3, 0.6, 0.9].forEach((d) => this.tone('square', 880, 860, 0.14, 0.07, undefined, d)); }
  title(): void {
    if (this.music.ring('title')) return;
    for (const f of [36.7, 55, 73.6, 110.4]) this.tone('sawtooth', f, f * 0.985, 4, 0.2);
    this.burst('lowpass', 900, 60, 2.2, 0.5);
  }
  land(): void {
    this.tone('sine', 120, 20, 1.1, 1.3);
    this.burst('lowpass', 2600, 60, 0.9, 1.2);
    this.burst('bandpass', 1600, 300, 0.5, 0.5, undefined, 0.12, 3);
  }
  /** The legs of the suit push off, and take the weight again. */
  jump(): void { this.tone('sawtooth', 110, 300, 0.16, 0.05); this.burst('bandpass', 420, 1100, 0.18, 0.16); }
  touchdown(): void { this.tone('sine', 96, 24, 0.42, 0.9); this.burst('lowpass', 1100, 90, 0.26, 0.5); this.burst('bandpass', 1500, 600, 0.12, 0.2, undefined, 0.05, 4); }
  suitOn(): void { [220, 330, 440].forEach((f, i) => this.tone('square', f, f, 0.09, 0.07, undefined, i * 0.12)); this.tone('sawtooth', 60, 240, 0.9, 0.08); }

  shot(): void {
    if (this.play('gvozd', GUN * 1.15)) return;
    this.burst('lowpass', 5200, 180, 0.3, 0.8);
    this.tone('sawtooth', 900, 45, 0.2, 0.45);
    this.tone('sine', 130, 35, 0.32, 0.7);
    this.tone('square', 2600, 5200, 0.14, 0.03, undefined, 0.17);
  }
  /** The pistol: a hard crack, a deep push, the slide, and the echo between the houses. */
  pistol(): void {
    if (this.play('eagle', GUN * 1.15)) { this.play('casing', 0.8, undefined, 0.5 + Math.random() * 0.12, 0.08); return; }
    this.burst('highpass', 2600, 1100, 0.05, 0.9);
    this.burst('lowpass', 4600, 120, 0.4, 1.25);
    this.tone('sine', 190, 32, 0.34, 1.1);
    this.burst('bandpass', 2600, 1700, 0.04, 0.3, undefined, 0.07, 5);
    this.burst('lowpass', 900, 140, 0.7, 0.28, undefined, 0.16);
  }
  /** The scatter gun. */
  blast(): void {
    if (this.play('kuvalda', GUN * 1.2)) return;
    this.burst('lowpass', 3800, 90, 0.55, 1.3);
    this.burst('highpass', 1800, 900, 0.09, 0.5);
    this.tone('sine', 150, 24, 0.5, 1.2);
    // The drum turns on.
    this.tone('square', 260, 150, 0.05, 0.12, undefined, 0.42);
    this.burst('bandpass', 1900, 1100, 0.06, 0.3, undefined, 0.52, 4);
  }
  arc(): void {
    if (this.play('groza', GUN * 0.8, undefined, 0, 0.09)) return;
    const f = 90 + Math.random() * 60;
    this.tone('sawtooth', f * 9, f, 0.1, 0.2);
    this.burst('highpass', 2400 + Math.random() * 2600, 1500, 0.1, 0.4);
    if (Math.random() < 0.3) this.burst('bandpass', 5200, 800, 0.16, 0.6, undefined, 0, 2);
  }
  lob(): void { if (this.play('samovar', GUN)) return; this.burst('bandpass', 320, 1500, 0.22, 0.9, undefined, 0, 2); this.tone('sine', 190, 60, 0.25, 0.8); this.tone('triangle', 1900, 1500, 0.3, 0.07, undefined, 0.05); }
  swap(to: WeaponId): void { if (this.play(`swap_${to}`, 0.8)) return; this.burst('bandpass', 700, 1500, 0.12, 0.3, undefined, 0, 3); this.tone('square', 210, 120, 0.05, 0.16, undefined, 0.24); this.burst('bandpass', 2200, 1200, 0.05, 0.3, undefined, 0.27, 4); }
  /** Glass breaks, and the air begins to fold. */
  jarOpen(at: P): void {
    for (let i = 0; i < 5; i++) { const f = 2600 + Math.random() * 3000; this.tone('triangle', f, f * 0.8, 0.12, 0.22, at, i * 0.025); }
    this.burst('highpass', 3500, 2500, 0.14, 0.4, at);
    this.tone('sine', 48, 520, 1.1, 0.9, at);
    this.burst('bandpass', 160, 2600, 1.1, 0.8, at, 0, 4);
  }
  spit(at: P): void { if (this.play('spit', BEAST, at)) return; this.burst('bandpass', 420, 1300, 0.14, 0.8, at, 0, 2); this.tone('sine', 320, 130, 0.12, 0.35, at); }
  splat(at: P): void { if (this.play('splat', BEAST, at)) return; this.burst('lowpass', 1300, 200, 0.2, 0.7, at); this.burst('highpass', 3200, 5200, 0.7, 0.12, at, 0.06); }
  /** Dry clicks from something with too many joints. */
  chitter(at: P): void { if (this.play('chitter', BEAST, at)) return; for (let i = 0; i < 9; i++) this.burst('bandpass', 1700 + Math.random() * 1500, 900, 0.03, 0.8, at, i * 0.045 + Math.random() * 0.02, 8); }
  giggle(at: P): void { if (this.play('giggle', BEAST, at)) return; const f = 520 + Math.random() * 160; for (let i = 0; i < 4; i++) this.tone('sawtooth', f * (1.25 - i * 0.09), f * (0.95 - i * 0.07), 0.08, 0.17, at, i * 0.11); }
  fizz(at: P): void { if (this.play('fizz', BEAST, at)) return; this.tone('sawtooth', 240, 1300, 0.55, 0.26, at); this.burst('highpass', 1500, 6000, 0.55, 0.45, at); }
  pop(at: P): void { if (this.play('pop', BEAST * 1.4, at)) return; this.burst('lowpass', 2300, 90, 0.4, 1.3, at); this.tone('sine', 210, 34, 0.35, 1, at); this.burst('bandpass', 800, 260, 0.35, 0.6, at, 0.08, 3); }
  screech(at: P): void { if (this.play('screech', BEAST, at)) return; const f = 1150 + Math.random() * 200; this.tone('sawtooth', f, f * 1.7, 0.2, 0.2, at); this.tone('sawtooth', f * 1.7, f * 0.7, 0.55, 0.24, at, 0.18); this.burst('bandpass', 2600, 1700, 0.6, 0.4, at, 0.1, 5); }
  flap(at: P): void { if (this.play('flap', BEAST, at)) return; for (let i = 0; i < 7; i++) this.burst('lowpass', 700, 180, 0.12, 0.7, at, i * 0.13 + Math.random() * 0.04); }
  stomp(at: P): void { if (this.play('stomp', BEAST * 1.4, at)) return; [0, 0.4, 0.75].forEach((late) => { this.tone('sine', 85, 26, 0.3, 1, at, late); this.burst('lowpass', 600, 90, 0.2, 0.7, at, late); }); }
  roarAt(at: P): void {
    if (this.play('roar', BEAST * 1.4, at)) return;
    this.tone('sawtooth', 88, 41, 1.5, 0.55, at);
    this.tone('sawtooth', 93, 37, 1.4, 0.5, at, 0.04);
    this.burst('bandpass', 520, 170, 1.5, 0.9, at, 0, 3);
  }
  /** Something heavy meets a wall. */
  slam(at: P): void { this.tone('sine', 110, 18, 0.9, 1.4, at); this.burst('lowpass', 1500, 60, 0.8, 1.2, at); for (let i = 0; i < 5; i++) this.burst('bandpass', 1500, 500, 0.08, 0.5, at, 0.2 + Math.random() * 0.6, 3); }
  dry(weapon: WeaponId): void { if (this.play(`dry_${weapon}`, 0.7)) return; this.tone('square', 320, 200, 0.04, 0.15); }
  reload(weapon: WeaponId): void {
    if (this.play(`reload_${weapon}`, 0.9, undefined, 0, 0.01)) return;
    this.burst('bandpass', 1500, 700, 0.09, 0.4, undefined, 0.1, 3);
    this.burst('bandpass', 900, 1900, 0.1, 0.5, undefined, 0.75, 3);
    this.tone('square', 190, 90, 0.07, 0.25, undefined, 1.25);
  }
  impact(at: P): void { this.burst('bandpass', 3400, 700, 0.12, 0.35, at, 0, 2); this.tone('triangle', 2900, 1300, 0.09, 0.12, at); }
  throwBolt(): void { this.burst('bandpass', 500, 1400, 0.16, 0.18); }
  clink(at: P, delay = 0): void { this.tone('triangle', 3700, 2900, 0.11, 0.3, at, delay); this.tone('triangle', 5300, 4400, 0.07, 0.18, at, delay); }
  /**
   * A boot as heavy as a car wheel. `weight` is 0 to 1, `side` which foot it is, and between walls the blow comes back.
   * The low end is what shakes; the middle is there for small loudspeakers, which cannot play the low end.
   */
  step(weight = 0.7, side = 1, walls = false): void {
    const hard = weight * LOUD;
    const vary = 0.94 + Math.random() * 0.12, f = vary * (side > 0 ? 1 : 0.93);
    this.tone('sine', 88 * f, 27, 0.5, 1.05 * hard);
    this.tone('sine', 70 * f, 30, 0.3, 0.5 * hard, undefined, 0.075);
    this.tone('triangle', 168 * f, 58, 0.13, 0.5 * hard);
    this.burst('lowpass', 1300 * vary, 85, 0.17, 0.75 * hard);
    // Grit under the sole, then loose plates that settle.
    this.burst('bandpass', 2100 * vary, 800, 0.13, 0.13 * hard, undefined, 0.02, 0.8);
    this.tone('triangle', 412 * f, 398 * f, 0.16, 0.05 * hard, undefined, 0.025);
    this.tone('triangle', 671 * f, 655 * f, 0.11, 0.035 * hard, undefined, 0.04);
    this.burst('bandpass', 3100 * vary, 1700, 0.05, 0.09 * hard, undefined, 0.085, 5);
    // The ram lets go of its pressure, and the motor lifts the other leg.
    this.burst('highpass', 3600, 5600, 0.14, 0.035 * hard, undefined, 0.12);
    this.tone('sawtooth', 96 * f, 178 * f, 0.2, 0.022, undefined, 0.17);
    if (walls) { this.burst('lowpass', 420, 70, 0.55, 0.22 * hard, undefined, 0.07); this.tone('sine', 64, 38, 0.5, 0.16 * hard, undefined, 0.09); }
  }
  /** A shot or a blow lands in something soft. */
  flesh(at: P): void { this.play('flesh', 0.9, at, 0, 0.1); }
  hurt(): void { this.play('hurt', 0.6); this.burst('lowpass', 1500, 120, 0.24, 0.7); this.tone('square', 150, 50, 0.22, 0.28); }
  /** In and out, through something that is not a nose. */
  breath(at: P): void { if (this.play('breath', BEAST * 0.7, at)) return; this.burst('bandpass', 380, 760, 0.55, 0.32, at, 0, 3); this.burst('bandpass', 620, 240, 0.75, 0.4, at, 0.62, 3); }
  growl(at: P, kind = 'likho'): void {
    if (this.play(`growl_${kind}`, BEAST, at)) return;
    const f = 62 + Math.random() * 28;
    this.tone('sawtooth', f, f * 0.55, 0.9, 0.4, at);
    this.tone('sawtooth', f * 1.52, f * 0.7, 0.8, 0.25, at, 0.03);
    this.burst('bandpass', 420, 210, 0.85, 0.4, at, 0, 5);
  }
  /** The pack gathers. A second voice answers the first. */
  howl(at: P): void {
    if (this.play('howl', BEAST * 1.2, at)) return;
    const f = 270 + Math.random() * 50;
    [[1, 0], [1.26, 0.9]].forEach(([k, late]) => {
      this.tone('triangle', f * k, f * k * 2.1, 0.5, 0.34, at, late);
      this.tone('triangle', f * k * 2.1, f * k * 1.75, 1.7, 0.42, at, late + 0.38);
      this.tone('sawtooth', f * k * 2.09, f * k * 1.72, 1.6, 0.06, at, late + 0.4);
    });
  }
  bark(at: P): void {
    if (this.play('bark', BEAST * 0.7, at)) return;
    const f = 250 + Math.random() * 90;
    for (let i = 0; i < 1 + Math.random() * 2; i++) {
      this.tone('sawtooth', f * 1.6, f * 0.6, 0.13, 0.42, at, i * 0.21);
      this.burst('bandpass', 1300, 480, 0.12, 0.7, at, i * 0.21, 2);
    }
  }
  yelp(at: P): void { if (this.play('yelp', BEAST, at)) return; this.tone('triangle', 620, 1250, 0.09, 0.45, at); this.tone('triangle', 1250, 430, 0.26, 0.45, at, 0.08); this.burst('lowpass', 1200, 200, 0.1, 0.4, at); }
  /** Wood under strain, when something that looks like a tree takes a step. */
  creak(at: P): void {
    if (this.play('creak', BEAST, at)) return;
    const f = 150 + Math.random() * 90;
    for (let i = 0; i < 5; i++) this.burst('bandpass', f * (4 + i), f * (3 + i * 0.6), 0.06, 0.9, at, i * 0.07 + Math.random() * 0.03, 9);
    this.tone('sawtooth', f, f * 0.7, 0.4, 0.16, at);
  }
  alert(at: P): void {
    if (this.play('alert', BEAST * 1.2, at)) return;
    this.tone('sawtooth', 210, 620, 0.5, 0.3, at);
    this.tone('sawtooth', 223, 90, 1, 0.3, at, 0.35);
    this.burst('bandpass', 800, 1700, 0.7, 0.45, at, 0, 6);
  }
  /** The sirens of the plant, rising and falling. */
  siren(seconds: number): void {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime, low = ctx.createBiquadFilter(), g = ctx.createGain();
    low.type = 'lowpass'; low.frequency.value = 1100;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.8);
    g.gain.setValueAtTime(0.2, t + seconds - 0.4);
    g.gain.linearRampToValueAtTime(0, t + seconds + 0.6);
    low.connect(g).connect(this.master);
    for (const [k, level] of [[1, 0.6], [1.013, 0.5], [0.5, 0.4]]) {
      const o = ctx.createOscillator(), a = ctx.createGain();
      o.type = 'sawtooth'; a.gain.value = level;
      o.frequency.setValueAtTime(190 * k, t);
      for (let s = 0; s < seconds; s += 4) {
        o.frequency.linearRampToValueAtTime(470 * k, t + s + 2.2);
        o.frequency.linearRampToValueAtTime(330 * k, t + s + 4);
      }
      o.connect(a).connect(low);
      o.start(t); o.stop(t + seconds + 0.7);
    }
  }
  /** The sirens of the whole town, which do not stop. `loud` is 0 to 1; from behind steel only the low part is heard. */
  alarm(loud: number, indoors = false): void {
    const ctx = this.ctx; if (!ctx) return;
    if (!this.town) {
      if (!loud) return;
      const low = ctx.createBiquadFilter(), gain = ctx.createGain(), nodes: OscillatorNode[] = [];
      low.type = 'lowpass'; low.frequency.value = 1300; gain.gain.value = 0;
      low.connect(gain).connect(this.master);
      // Three horns that never quite agree, all of them rising and falling.
      for (const [f, rate, level] of [[392, 0.21, 0.5], [398, 0.197, 0.4], [197, 0.205, 0.45]]) {
        const o = ctx.createOscillator(), a = ctx.createGain(), sweep = ctx.createOscillator(), depth = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = f; a.gain.value = level;
        sweep.frequency.value = rate; depth.gain.value = f * 0.24;
        sweep.connect(depth).connect(o.frequency);
        o.connect(a).connect(low);
        o.start(); sweep.start();
        nodes.push(o, sweep);
      }
      this.town = { low: low.frequency, gain, nodes };
    }
    const { low, gain, nodes } = this.town;
    low.setTargetAtTime(indoors ? 260 : 1300, ctx.currentTime, 0.25);
    gain.gain.setTargetAtTime(loud * (indoors ? 0.11 : 0.19), ctx.currentTime, loud ? 0.9 : 0.2);
    if (loud) return;
    for (const n of nodes) n.stop(ctx.currentTime + 1);
    this.town = null;
  }
  private town: { low: AudioParam; gain: GainNode; nodes: OscillatorNode[] } | null = null;
  /** The old motor of the gate takes the current. */
  mains(at: P): void {
    this.burst('highpass', 3200, 1400, 0.3, 0.5, at);
    this.tone('sawtooth', 48, 100, 2.4, 0.4, at, 0.2);
    for (const d of [2.4, 2.7, 3.1, 3.6]) this.tone('square', 140, 60, 0.1, 0.3, at, d);
  }
  /** A steel gate falls shut, and the hall answers. */
  slamGate(): void {
    this.burst('lowpass', 1400, 50, 1.6, 1.5);
    this.tone('sine', 70, 24, 1.6, 1.4);
    this.burst('bandpass', 900, 260, 1.1, 0.7, undefined, 0.05, 6);
    this.burst('bandpass', 420, 180, 2.4, 0.35, undefined, 0.3, 4);
  }
  /** The explosion, and the roar of the open reactor afterwards. */
  explosion(): void {
    this.tone('sine', 95, 16, 2.6, 1.6);
    this.burst('lowpass', 3200, 40, 2.8, 1.5);
    this.tone('sine', 70, 14, 2.4, 1.3, undefined, 0.45);
    this.burst('lowpass', 900, 50, 3.4, 1, undefined, 0.5);
    this.burst('highpass', 2500, 5000, 1.6, 0.12, undefined, 0.7);
  }
  /** How loudly the open reactor roars, 0 to 1. */
  roar(level: number): void {
    const ctx = this.ctx; if (!ctx || (!this.fire && level < 0.01)) return;
    if (!this.fire) {
      this.fire = this.loop('lowpass', 170, 2, 0);
      this.wobble(this.fire.filter.frequency, 0.4, 50);
    }
    this.fire.gain.gain.setTargetAtTime(level * 0.8, ctx.currentTime, 0.3);
  }
  /** Rusted iron is dragged over stone, for so many seconds. */
  lid(seconds = 1.6, at?: P): void {
    for (let t = 0; t < seconds - 0.2; t += 0.22 + Math.random() * 0.12) { this.burst('bandpass', 420 + Math.random() * 300, 260, 0.3, 0.7, at, t, 6); this.tone('sawtooth', 96 + Math.random() * 30, 70, 0.26, 0.12, at, t); }
    this.tone('sine', 120, 34, 0.4, 0.9, at, seconds - 0.1);
    this.tone('triangle', 540, 300, 0.7, 0.25, at, seconds - 0.1);
  }
  /** A big hand wheel turns, and water starts to run in the pipes. */
  valve(at: P): void {
    for (let i = 0; i < 5; i++) this.tone('triangle', 700 + i * 60, 420, 0.2, 0.3, at, i * 0.2);
    this.burst('bandpass', 300, 900, 2.4, 0.9, at, 0.7, 2);
  }
  /** The great sluice: a gate as heavy as a lorry, and a lake that runs off. */
  sluice(): void {
    this.lid(2.2);
    this.burst('lowpass', 900, 120, 6, 1.1, undefined, 0.4);
    this.burst('bandpass', 1500, 380, 5, 0.4, undefined, 0.8, 0.7);
    this.tone('sine', 52, 30, 4, 0.7, undefined, 0.3);
  }
  /** A boot on a rung of the ladder. */
  rung(): void { this.tone('triangle', 620 + Math.random() * 120, 380, 0.16, 0.22); this.burst('bandpass', 1500, 700, 0.08, 0.25, undefined, 0, 4); }
  /** The emergency stop: a heavy switch, and all the bells of the control room. */
  button(): void {
    this.burst('lowpass', 1800, 200, 0.14, 0.9);
    this.tone('sine', 110, 40, 0.5, 0.9);
    for (let i = 0; i < 10; i++) this.tone('square', i % 2 ? 880 : 1174, i % 2 ? 880 : 1174, 0.13, 0.06, undefined, 0.25 + i * 0.15);
  }
  splash(at?: P): void { this.burst('bandpass', 1300, 320, 0.4, 0.9, at, 0, 0.8); this.burst('highpass', 2600, 1200, 0.3, 0.2, at, 0.05); }
  /** A boot in shallow water. */
  wade(): void { this.burst('bandpass', 900, 320, 0.38, 0.42 * LOUD); this.burst('highpass', 2200, 3600, 0.3, 0.07 * LOUD, undefined, 0.06); this.tone('sine', 78, 27, 0.32, 0.75 * LOUD); this.tone('sawtooth', 90, 165, 0.2, 0.02, undefined, 0.17); }
  /** Somebody else's foot in the water, a moment after the hero's own. */
  second(at: P): void { this.burst('bandpass', 700, 330, 0.22, 0.5, at, 0.17); this.tone('sine', 68, 34, 0.14, 0.6, at, 0.17); }
  /** Something breathes out under the water. */
  gurgle(at: P): void { if (this.play('gurgle', BEAST, at)) return; for (let i = 0; i < 6; i++) this.tone('sine', 90 + Math.random() * 70, 190 + Math.random() * 160, 0.12, 0.6, at, i * 0.11 + Math.random() * 0.05); }
  drip(): void { const f = 1100 + Math.random() * 900; this.tone('sine', f, f * 1.6, 0.07, 0.05); }
  dawn(): void { [392, 294, 220].forEach((f, i) => this.tone('sine', f, f * 0.99, 1.6, 0.07, undefined, i * 0.2)); }
  /** A night hag calls. */
  wail(at: P): void {
    if (this.play('wail', BEAST, at)) return;
    const f = 420 + Math.random() * 120;
    this.tone('sine', f, f * 1.7, 0.6, 0.4, at);
    this.tone('sine', f * 1.7, f * 0.8, 1.1, 0.4, at, 0.55);
    this.burst('bandpass', f * 2, f * 1.4, 1.5, 0.35, at, 0.1, 9);
  }
  monsterHurt(at: P, kind?: string): void { if (this.play(`hurt_${kind}`, BEAST, at)) return; this.tone('sawtooth', 330, 120, 0.22, 0.35, at); this.burst('lowpass', 1200, 200, 0.13, 0.5, at); }
  monsterDead(at: P, kind?: string): void {
    if (this.play(`dead_${kind}`, BEAST * 1.1, at)) return;
    this.tone('sawtooth', 270, 38, 1.2, 0.45, at);
    this.burst('bandpass', 1000, 150, 1.1, 0.5, at, 0, 3);
  }
  anomalyFire(kind: AnomalyKind, at: P): void {
    if (kind === 'crush') { this.tone('sine', 55, 420, 0.9, 0.7, at); this.burst('bandpass', 180, 2300, 0.9, 0.6, at, 0, 4); }
    if (kind === 'shock') { this.tone('sawtooth', 90, 1500, 0.45, 0.35, at); this.crackle(at, 9, 0.6); }
    if (kind === 'flame') this.burst('bandpass', 300, 1500, 0.32, 0.8, at, 0, 2);
    if (kind === 'spring') this.tone('sine', 60, 150, 0.09, 0.9, at);
  }
  /** Small sparks, one after the other. */
  private crackle(at: P, count: number, level: number): void { for (let i = 0; i < count; i++) this.burst('highpass', 2500 + Math.random() * 3500, 1800, 0.025, level * (0.4 + Math.random() * 0.6), at, Math.random() * 0.4); }
  /** The electric one lets go. */
  discharge(at: P): void { this.burst('highpass', 6500, 900, 0.35, 1.2, at); this.burst('lowpass', 2400, 60, 0.7, 1.1, at, 0.02); this.tone('sawtooth', 1300, 45, 0.3, 0.5, at); this.crackle(at, 12, 0.5); }
  /** Fire that comes out of the ground, for as long as it burns. */
  jet(at: P): void { this.tone('sine', 90, 32, 0.5, 1.1, at); this.burst('lowpass', 1500, 420, FLAME.burn, 1.1, at, 0, 0.8); this.burst('bandpass', 2600, 900, FLAME.burn, 0.35, at, 0.03, 0.7); }
  launch(at: P): void { this.tone('sine', 48, 260, 0.35, 1.2, at); this.burst('bandpass', 240, 2600, 0.6, 0.9, at, 0, 1.2); }
  /** What each kind sounds like while it waits. Returns the seconds until the next time. */
  murmurOf(kind: AnomalyKind, at: P): number {
    if (kind === 'crush') { this.burst('bandpass', 210, 330, 1.5, 0.35, at, 0, 5); this.tone('sine', 52, 61, 1.5, 0.3, at); return 1.3; }
    if (kind === 'shock') { this.crackle(at, 2 + Math.floor(Math.random() * 5), 0.4); this.tone('sawtooth', 100, 100, 0.25, 0.09, at); return 0.25 + Math.random() * 0.7; }
    if (kind === 'flame') { this.burst('bandpass', 800, 500, 1, 0.2, at, 0, 0.8); this.crackle(at, 2, 0.12); return 0.8; }
    this.tone('sine', 70, 118, 0.35, 0.5, at); this.burst('bandpass', 420, 1400, 0.5, 0.22, at, 0.05, 2);
    return 1.82;
  }
  /** Two notes before the suit speaks up. */
  warning(): void { [0, 0.16].forEach((d) => this.tone('square', 1240, 1240, 0.09, 0.07, undefined, d)); }
  anomalyCrush(at: P): void { this.tone('sine', 160, 24, 0.8, 1.2, at); this.burst('lowpass', 3000, 70, 0.6, 1, at); }
  pickup(): void { this.tone('square', 520, 520, 0.07, 0.1); this.tone('square', 780, 780, 0.1, 0.1, undefined, 0.07); }
  /** A medkit: the hiss of an injection, and a tone that rises. */
  treat(): void { this.burst('highpass', 2600, 4200, 0.3, 0.22); this.tone('sine', 330, 440, 0.16, 0.16, undefined, 0.12); this.tone('sine', 495, 660, 0.24, 0.14, undefined, 0.26); }
  /** A lid or a door of thin metal, and what is behind it. */
  search(empty: boolean): void {
    this.burst('bandpass', 900, 2100, 0.09, 0.5, undefined, 0, 4);
    this.tone('sawtooth', 130, 210, 0.2, 0.07, undefined, 0.05);
    this.burst('lowpass', 700, 200, 0.12, 0.6, undefined, 0.22);
    if (!empty) this.burst('highpass', 3200, 2200, 0.05, 0.25, undefined, 0.3);
  }
  /** Heavy soles on a stiff mat: left, right, and once more. */
  wipe(): void {
    for (let i = 0; i < 4; i++) {
      const at = i * 0.34, out = i % 2 === 0;
      this.burst('bandpass', out ? 700 : 1500, out ? 1600 : 800, 0.26, 0.55, undefined, at, 0.9);
      this.burst('highpass', 3400, 2600, 0.2, 0.09, undefined, at + 0.03);
      this.tone('sine', 74, 48, 0.12, 0.22, undefined, at);
    }
  }
  denied(): void { this.tone('square', 160, 150, 0.12, 0.2); this.tone('square', 130, 120, 0.18, 0.2, undefined, 0.14); }
  /** The suit runs out of breath: a hum that sinks. */
  powerDown(loud: number): void { this.tone('triangle', 620, 180, 0.5, 0.3 * loud); this.tone('sawtooth', 150, 45, 0.8, 0.22 * loud, undefined, 0.08); }
  door(at: P): void {
    this.burst('lowpass', 420, 260, 2.2, 0.9, at, 0, 5);
    this.tone('sawtooth', 58, 74, 2.2, 0.4, at);
    this.tone('sine', 90, 30, 0.5, 1, at, 2.1);
  }
  /** Something big is done: what the chapter was about, or its last switch. */
  mission(delay = 0): void { if (!this.music.ring('mission', delay)) this.artefact(); }
  /** One step of many is done. */
  task(delay = 0): void { this.music.ring('task', delay); }
  checkpoint(): void { this.music.ring('checkpoint'); }
  artefact(): void { [262, 311, 392, 523, 622].forEach((f, i) => this.tone('sine', f, f * 1.003, 2.4, 0.16, undefined, i * 0.13)); }
  /** What one of Vera's six friends does. */
  friend(what: string, at: P): void {
    // Knuckles on steel, and the wave after them.
    if (what === 'tap') { this.tone('triangle', 1250, 840, 0.09, 0.75, at); this.burst('bandpass', 2300, 1400, 0.05, 0.7, at, 0, 5); this.tone('sine', 230, 150, 0.16, 0.5, at); }
    else if (what === 'pulse') { this.tone('sine', 90, 24, 1.1, 1.4, at); this.burst('bandpass', 500, 4200, 0.9, 0.8, at, 0, 2); for (let i = 0; i < 4; i++) this.tone('sine', 640 + i * 210, 610 + i * 190, 0.8, 0.09, at, i * 0.05); }
    else if (what === 'roots') { this.burst('lowpass', 420, 130, 0.8, 0.9, at); for (let i = 0; i < 6; i++) this.burst('bandpass', 900 + Math.random() * 900, 500, 0.04, 0.6, at, i * 0.12 + Math.random() * 0.05, 6); }
    else if (what === 'root') { this.burst('lowpass', 1300, 120, 0.3, 1, at); this.tone('sawtooth', 150, 45, 0.2, 0.3, at); }
    else if (what === 'trowel') for (let i = 0; i < 3; i++) { this.burst('bandpass', 2600, 4100, 0.16, 0.5, at, i * 0.28, 4); this.tone('triangle', 2100, 2350, 0.12, 0.12, at, i * 0.28); }
    else if (what === 'grit') { this.burst('bandpass', 1500, 2500, 0.35, 0.4, at, 0, 3); this.tone('sine', 62, 44, 1.4, 0.5, at, 0.5); }
    else if (what === 'wall') for (let i = 0; i < 12; i++) this.burst('lowpass', 1900 - i * 60, 260, 0.09, 0.8, at, i * 0.026 + Math.random() * 0.02);
    else if (what === 'rubble') { this.burst('lowpass', 1700, 90, 0.6, 1.1, at); for (let i = 0; i < 8; i++) this.burst('bandpass', 1300, 600, 0.06, 0.5, at, 0.1 + Math.random() * 0.6, 3); }
    // An old flash charges with a whistle that climbs out of hearing.
    else if (what === 'aim') this.tone('sine', 1700, 7400, 1.15, 0.13, at);
    else if (what === 'flash') { this.burst('highpass', 5200, 900, 0.22, 1.1, at); this.tone('square', 1500, 240, 0.05, 0.4, at); this.friend('winder', at); }
    else if (what === 'winder') { this.tone('square', 900, 420, 0.03, 0.22, at); for (let i = 0; i < 7; i++) this.burst('bandpass', 3100, 2500, 0.02, 0.35, at, 0.25 + i * 0.045, 7); }
    else if (what === 'spoilt') { this.tone('sine', 5200, 260, 0.4, 0.2, at); this.crackle(at, 5, 0.3); }
    else if (what === 'gone') this.burst('bandpass', 2400, 300, 0.6, 0.6, at, 0, 2);
    else if (what === 'reel') { this.burst('highpass', 3500, 3300, 1.2, 0.09, at); this.tone('triangle', 96, 92, 1.1, 0.07, at); }
    else if (what === 'crackle') this.burst('bandpass', 2600, 900, 0.09, 0.6, at, 0, 4);
    // The tape runs out of the broken machine, faster and faster.
    else if (what === 'tape') { this.tone('sawtooth', 180, 1900, 0.7, 0.3, at); this.burst('bandpass', 700, 5200, 0.8, 0.6, at, 0, 3); this.tone('sine', 70, 30, 0.5, 0.8, at, 0.7); }
    else if (what === 'bag') { this.tone('triangle', 2900, 2700, 0.09, 0.3, at); this.tone('triangle', 3500, 3300, 0.09, 0.25, at, 0.16); }
    else if (what === 'spilt') { this.burst('highpass', 3800, 6000, 0.3, 0.6, at); for (let i = 0; i < 5; i++) this.tone('triangle', 3200 + Math.random() * 2200, 2800, 0.07, 0.2, at, Math.random() * 0.25); }
    // What is done to help: a battery that fills a lamp, a plug, a brick in its place, a heart, and a key pressed for the last time.
    else if (what === 'power') { this.tone('sine', 110, 620, 1.3, 0.35, at); this.crackle(at, 6, 0.35); this.tone('triangle', 1240, 1238, 1.6, 0.12, at, 1.1); }
    else if (what === 'plug') { this.burst('bandpass', 1900, 900, 0.05, 0.8, at, 0, 5); this.burst('highpass', 2600, 3600, 1.6, 0.16, at, 0.1); }
    else if (what === 'taken' || what === 'hang') this.burst('highpass', 3000, 5200, 0.18, 0.4, at);
    else if (what === 'brick') { this.burst('lowpass', 1500, 180, 0.16, 1, at); this.tone('sine', 130, 60, 0.2, 0.7, at); this.friend('trowel', at); }
    else if (what === 'camera') this.friend('winder', at);
    else if (what === 'picture') this.friend('flash', at);
    else if (what === 'pulsed') { this.tone('sine', 62, 40, 0.2, 1.2, at); this.tone('sine', 54, 36, 0.24, 0.9, at, 0.26); }
    else if (what === 'stop') { this.burst('bandpass', 1300, 700, 0.06, 1, at, 0, 5); this.tone('sawtooth', 96, 20, 0.5, 0.14, at); }
    // The low note of the others, and this time a chord grows out of it.
    else if (what === 'freed') [147, 220, 293.7, 370, 440, 587.3].forEach((f, i) => this.tone('sine', f, f * 1.002, 4.6 - i * 0.3, 0.26 - i * 0.03, at, i * 0.28));
    else if (what === 'knocks') for (let i = 0; i < 10; i++) { this.tone('triangle', 900, 610, 0.08, 0.5, at, i * 0.16); this.burst('bandpass', 1700, 1000, 0.05, 0.5, at, i * 0.16, 5); }
    // Cloth and joints, as somebody straightens up.
    else if (what === 'looms') { this.tone('sine', 58, 41, 1.8, 0.8, at); for (let i = 0; i < 5; i++) this.burst('bandpass', 700 + i * 90, 380, 0.05, 0.5, at, 0.15 + i * 0.19, 7); }
    else if (what === 'dark') { this.burst('highpass', 4200, 1500, 0.12, 0.7, at); this.tone('sine', 120, 30, 0.6, 0.7, at); }
    else if (what === 'watch') { this.tone('square', 3400, 3300, 0.012, 0.35, at); this.tone('square', 2700, 2600, 0.012, 0.25, at, 0.5); }
    else if (what === 'breath') { this.burst('bandpass', 420, 760, 1.1, 0.3, at, 0, 3); this.burst('bandpass', 700, 300, 1.4, 0.3, at, 1.4, 3); }
    else if (what === 'roused') { this.tone('sine', 196, 92, 1.5, 0.5, at); this.tone('sine', 208, 95, 1.5, 0.4, at); this.burst('bandpass', 500, 240, 1.3, 0.4, at, 0, 4); }
    // A long breath out, and one low note that nobody plays.
    else if (what === 'rest') { this.burst('bandpass', 620, 210, 2.6, 0.5, at, 0, 2); this.tone('sine', 147, 146, 3.6, 0.3, at, 0.3); this.tone('sine', 220, 219, 3.2, 0.18, at, 0.6); this.tone('sine', 293.7, 293, 2.8, 0.1, at, 1); }
  }
  /** Someone far away in time, talking: a few soft syllables. */
  murmur(at: P): void {
    for (let i = 0; i < 7; i++) {
      const f = 150 + Math.random() * 60, t = i * 0.16 + Math.random() * 0.05;
      this.tone('triangle', f, f * 0.9, 0.14, 0.13, at, t);
      this.burst('bandpass', 700 + Math.random() * 900, 600, 0.13, 0.16, at, t, 5);
    }
  }
  /** A hand crank on a chain, and slats that come down one after another. */
  crank(at: P): void {
    for (let i = 0; i < 14; i++) { this.tone('triangle', 900 + (i % 2) * 180, 620, 0.06, 0.3, at, i * 0.13); this.burst('bandpass', 1100, 500, 0.12, 0.6, at, i * 0.13 + 0.05, 4); }
    this.tone('sine', 90, 30, 0.4, 1, at, 1.9);
    this.burst('lowpass', 900, 120, 0.4, 0.8, at, 1.9);
  }
  /** A big knife switch goes over, and something far away starts to hum. */
  breaker(at: P): void { this.burst('lowpass', 2400, 200, 0.12, 1, at); this.tone('square', 170, 60, 0.12, 0.5, at); this.burst('highpass', 3500, 1600, 0.18, 0.4, at, 0.03); this.tone('sawtooth', 50, 50.4, 1.6, 0.16, at, 0.15); }
  /** Too much current in old cables: a hum that climbs until something gives way. */
  overload(at: P, long: number): void {
    this.tone('sawtooth', 50, 104, long, 0.3, at, 0.1);
    this.tone('sine', 100, 420, long, 0.22, at, 0.1);
    for (let t = long * 0.4; t < long; t += 0.08 + Math.random() * 0.22) this.burst('highpass', 4200, 1800, 0.05, 0.35, at, t);
  }
  /** The bang, glass falling, and then every motor and lamp running down. */
  shortCircuit(at: P): void {
    this.blast();
    this.slam(at);
    for (let i = 0; i < 9; i++) this.burst('highpass', 5200, 2600, 0.06, 0.3, at, 0.25 + Math.random() * 1.1);
    this.powerDown(1);
  }
  /** The hall wakes: motors, belts, and lamps that ping one after another. */
  hall(at: P): void {
    this.breaker(at);
    this.tone('sawtooth', 24, 96, 2.2, 0.35, undefined, 0.3);
    this.burst('lowpass', 160, 620, 2.8, 0.5, undefined, 0.3, 2);
    for (let i = 0; i < 9; i++) this.tone('triangle', 2300 + Math.random() * 900, 2100, 0.08, 0.09, undefined, 0.3 + i * 0.12);
  }
  /** Forty recorders say the same thing at once, and stop. */
  choir(places: P[]): void { for (const at of places) for (const late of [0, 0.02 + Math.random() * 0.05]) for (let i = 0; i < 13; i++) { const f = 210 + ((i * 53) % 90); this.tone('sawtooth', f, f * 0.9, 0.15, 0.07, at, late + i * 0.2); this.burst('bandpass', 900 + ((i * 397) % 1300), 700, 0.14, 0.13, at, late + i * 0.2, 6); } }
  /** A key goes down, and a tape begins to turn. */
  tape(at: P): void { this.burst('bandpass', 1800, 700, 0.05, 0.8, at, 0, 3); this.tone('square', 150, 90, 0.05, 0.3, at); this.burst('highpass', 3800, 4200, 5, 0.05, at, 0.1); }
  /** The goods lift, for so many seconds. */
  lift(seconds: number): void {
    this.burst('bandpass', 700, 240, 0.7, 0.8, undefined, 0, 5);
    this.tone('sine', 80, 30, 0.4, 0.9, undefined, 0.6);
    this.tone('sawtooth', 62, 58, seconds, 0.12, undefined, 0.7);
    this.burst('lowpass', 260, 200, seconds, 0.35, undefined, 0.7, 4);
    for (let t = 1.2; t < seconds; t += 0.7 + Math.random() * 0.5) this.tone('triangle', 380 + Math.random() * 200, 250, 0.2, 0.12, undefined, t);
    this.tone('sine', 95, 28, 0.5, 1, undefined, seconds + 0.5);
  }
  /** Four notes before an announcement at the station. */
  chime(at: P): void { [392, 494, 587, 494].forEach((f, i) => { this.tone('sine', f, f * 0.998, 1.3, 0.5, at, i * 0.34); this.tone('triangle', f * 2, f * 2, 0.6, 0.08, at, i * 0.34); }); }
  /** A set of points that has not moved for forty years. */
  points(at: P): void { this.lid(1.1, at); this.burst('bandpass', 1500, 500, 0.12, 1, at, 1.2, 4); this.tone('triangle', 820, 780, 1.6, 0.3, at, 1.2); }
  /** An engine without fuel starts all the same. */
  engine(at: P): void {
    for (let i = 0; i < 6; i++) this.burst('lowpass', 420, 90, 0.2, 1, at, i * 0.24);
    this.tone('sawtooth', 26, 62, 3, 0.7, at, 1.3);
    this.tone('sawtooth', 311, 308, 1.1, 0.25, at, 2.2); this.tone('sawtooth', 370, 366, 1.1, 0.25, at, 2.2);
    for (let i = 0; i < 5; i++) this.tone('sine', 90, 30, 0.3, 1, at, 2.4 + i * 0.16);
  }
  /** One turn of the wheels, over a gap in the rails. */
  wheels(at: P): void { for (const d of [0, 0.13]) { this.tone('sine', 105, 42, 0.12, 0.9, at, d); this.burst('bandpass', 1300, 700, 0.07, 0.6, at, d, 4); } this.tone('sawtooth', 48, 44, 0.7, 0.3, at); }
  /** One knock of the great antenna. */
  tap(loud: number): void { this.burst('bandpass', 1500, 380, 0.035, loud, undefined, 0, 1.4); this.tone('square', 190, 80, 0.03, loud * 0.35); }
  /** Wheels on old rails, `fast` from 0 to 1, with a blow at every joint. */
  private rolling: ReturnType<Sound['loop']> | null = null;
  private joint = 0;
  roll(fast: number, dt: number): void {
    const ctx = this.ctx; if (!ctx || (!this.rolling && fast < 0.01)) return;
    this.rolling ??= this.loop('bandpass', 240, 1.1, 0);
    this.rolling.gain.gain.setTargetAtTime(Math.min(1, fast * 1.6) * 0.55, ctx.currentTime, 0.12);
    this.rolling.filter.frequency.setTargetAtTime(150 + fast * 420, ctx.currentTime, 0.12);
    this.joint += fast * 30 * dt;
    if (this.joint < 12) return;
    this.joint = 0;
    for (const d of [0, 0.07]) { this.tone('sine', 120, 48, 0.09, 0.4, undefined, d); this.burst('bandpass', 1500, 800, 0.04, 0.22, undefined, d, 4); }
  }
  /** Something of our own, on six old strings. */
  guitar(): void {
    const string = (f: number, at: number, loud = 0.22) => { this.tone('triangle', f, f * 0.998, 1.9, loud, undefined, at); this.tone('sawtooth', f * 2, f * 1.996, 0.5, loud * 0.12, undefined, at); };
    [[110, 220, 262, 330, 262, 220], [98, 196, 247, 294, 247, 196], [87.3, 175, 220, 262, 349, 262], [82.4, 165, 208, 247, 208, 165]].forEach((bar, b) => bar.forEach((f, i) => string(f, b * 1.5 + i * 0.25, i ? 0.17 : 0.28)));
    [110, 165, 220, 262, 330].forEach((f, i) => string(f, 6 + i * 0.05, 0.2));
  }
  /** A cloth is shaken out, backwards, and something is no longer there. */
  fold(gone: boolean): void {
    this.burst('bandpass', 260, 3400, 0.16, 0.8, undefined, 0, 1.5);
    this.tone('sine', 900, 90, 0.3, 0.35, undefined, 0.12);
    if (gone) { this.tone('sine', 62, 30, 0.6, 1, undefined, 0.14); this.burst('highpass', 5000, 1200, 0.25, 0.3, undefined, 0.14); }
  }
  radio(): void { this.burst('bandpass', 1900, 2600, 0.12, 0.16, undefined, 0, 2); this.tone('square', 1250, 1250, 0.05, 0.04, undefined, 0.1); }
  /** Sounds of the last chapters, by the name of what happened. */
  act(name: string, at?: P): void {
    const steel = (f: number, level: number, delay = 0) => { this.tone('triangle', f, f * 0.98, 1.1, level, at, delay); this.tone('sine', f * 2.76, f * 2.7, 0.7, level * 0.5, at, delay); this.burst('bandpass', f * 4, f * 2, 0.09, level * 1.6, at, delay, 3); };
    switch (name) {
      case 'bang': [0, 0.9, 1.7].forEach((d) => steel(74, 0.8, d)); break;
      case 'answer': case 'static': this.burst('highpass', 1600, 3400, 1.3, 0.6); for (let i = 0; i < 9; i++) this.burst('bandpass', 900 + Math.random() * 3000, 800, 0.07, 0.5, undefined, i * 0.13, 6); break;
      case 'scream': this.tone('sawtooth', 420, 1500, 0.35, 0.3); this.tone('sawtooth', 1500, 240, 1, 0.32, undefined, 0.3); this.tone('square', 1540, 260, 0.9, 0.1, undefined, 0.32); this.burst('bandpass', 2600, 900, 1.2, 0.6, undefined, 0.1, 4); break;
      case 'leap': this.burst('bandpass', 380, 1700, 0.3, 0.5); break;
      case 'land': [0, 0.25, 0.4].forEach((d) => this.burst('lowpass', 900, 90, 0.3, 0.9, at, d)); this.radio(); break;
      case 'robbed': this.burst('highpass', 3800, 1500, 0.16, 0.8, at); this.tone('triangle', 2600, 1100, 0.14, 0.3, at); break;
      case 'panic': this.tone('sawtooth', 300, 520, 0.18, 0.4, at); this.tone('sawtooth', 520, 260, 0.4, 0.4, at, 0.16); break;
      case 'tear': this.burst('bandpass', 1400, 2600, 0.7, 0.5, undefined, 0, 6); break;
      case 'torn': steel(190, 0.5); this.burst('lowpass', 1500, 100, 0.4, 0.9); break;
      case 'blast': case 'outside': this.explosion(); break;
      case 'rocket': this.burst('bandpass', 600, 2600, 0.7, 0.8); this.explosion(); [0.6, 1.1, 1.8, 2.7].forEach((d) => { this.tone('sawtooth', 210 + d * 40, 60, 1.3, 0.22, undefined, d); this.burst('bandpass', 1100, 300, 1.2, 0.5, undefined, d, 7); }); break;
      case 'crane': this.mains(at ?? { x: 0, z: 0 }); break;
      case 'hook': steel(260, 0.35); break;
      case 'rivet': for (let i = 0; i < 9; i++) { this.burst('bandpass', 1900, 900, 0.05, 0.6, undefined, i * 0.11, 3); this.tone('square', 150, 90, 0.05, 0.22, undefined, i * 0.11); } break;
      case 'plate': steel(88, 0.9); this.burst('lowpass', 1300, 60, 0.6, 1); break;
      case 'bolt': [0, 0.14, 0.28, 0.42].forEach((d) => this.burst('bandpass', 1500, 1100, 0.06, 0.6, undefined, d, 5)); steel(170, 0.4, 0.5); break;
      case 'inhale': this.tone('sine', 60, 260, 1.4, 0.35); break;
      case 'breath': this.tone('sine', 320, 50, 0.9, 0.6); this.burst('bandpass', 700, 200, 0.8, 0.7); break;
      case 'knock': [0, 0.55, 1.1].forEach((d) => steel(132, 0.9, d)); break;
      case 'knockOnce': steel(132, 0.9); break;
      case 'hand': [196, 247, 294].forEach((f, i) => this.tone('sine', f, f, 1.8, 0.12, undefined, i * 0.18)); break;
      case 'closed': steel(66, 1); this.dawn(); break;
      case 'film': [131, 196, 247, 294, 392].forEach((f, i) => this.tone('sine', f, f * 1.002, 7, 0.1, undefined, 1 + i * 0.9)); break;
      case 'split': this.explosion(); this.lid(2.4); break;
      case 'crack': this.burst('highpass', 2400, 1200, 0.14, 0.5, at); break;
      // With the Deadringer: louder, and clear about where it comes from.
      case 'crackHeard':
        this.crying = true;
        for (const late of [0, 0.16, 0.38]) this.burst('highpass', 2400, 1200, 0.16, 0.9, at, late);
        this.burst('bandpass', 500, 180, 0.8, 0.8, at, 0.1, 4);
        this.crying = false;
        break;
      case 'fall': this.tone('sine', 90, 24, 0.4, 0.9, at); this.burst('lowpass', 1500, 80, 0.4, 1, at); break;
      case 'omni': this.tone('sawtooth', 90, 420, 0.7, 0.18); this.burst('bandpass', 500, 2400, 0.6, 0.4); break;
      case 'ringer': case 'hush': this.tone('sine', 700, 90, 0.8, 0.25); break;
      case 'minute': [880, 440, 220].forEach((f, i) => this.tone('sine', f, f * 0.5, 0.9, 0.16, undefined, i * 0.12)); break;
      case 'jump': [0, 0.09, 0.18, 0.27].forEach((d) => this.tone('square', 1900, 1700, 0.03, 0.2, undefined, d)); this.tone('sine', 70, 24, 0.9, 0.9); break;
      case 'herd': if (at) { this.howl(at); this.growl(at); } break;
    }
  }
  detector(closeness: number): void { this.tone('sine', 640 + closeness * 700, 640 + closeness * 700, 0.07, 0.09); }
  end(won: boolean): void { this.music.play(null); if (!this.music.ring(won ? 'chapter' : 'dead')) (won ? [196, 233, 294, 349] : [110, 104, 98, 55]).forEach((f, i) => this.tone('triangle', f, f, 2.6, 0.25, undefined, i * 0.4)); }
}
