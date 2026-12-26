import type { Sound } from './audio';
import { reception, type StationId } from './sim/stations';
import type { World } from './sim/world';
import data from './stations.json';
import { untagged } from './voices';

/** What a station says: from which second to which, in Russian, and what the suit makes of it. */
export interface Cue { from: number; to: number; ru: string; en: string }
/** `dial` is where the suit finds it, `seconds` how long it lasts before it begins again. */
export interface Programme { file: string; dial: string; seconds: number; cues: Cue[] }
export const PROGRAMMES = data as unknown as Record<StationId, Programme>;

/** What the suit shows while it hears something. `strength` is 0 to 1. */
export interface Heard { id: StationId; dial: string; strength: number; quiet: boolean; cue: Cue | null }

/** The recording is fetched this many metres away, and forgotten a little beyond. */
const FETCH = 130;
/** Words can be made out from this strength on. Below it there is only a voice. */
export const WORDS = 0.42;
/** How far a station steps back while somebody of this world speaks. */
const POLITE = 0.4;

interface Chain { out: GainNode; pan: StereoPannerNode; low: BiquadFilterNode; high: BiquadFilterNode; voice: GainNode; fading: GainNode; static: GainNode; crackle: BiquadFilterNode; whistle: OscillatorNode; tone: GainNode; meter: AnalyserNode }

/** The receiver of the suit. Coming nearer to a station is like turning the dial: first static and a falling whistle, then a voice far away, then every word. */
export class Radio {
  heard: Heard | null = null;
  /** How loud the station is at this very moment, 0 to 1. Its dust dances to it. */
  level = 0;
  private chain: Chain | null = null;
  private readonly tapes = new Map<StationId, AudioBuffer | 'coming' | 'missing'>();
  private source: AudioBufferSourceNode | null = null;
  private on: StationId | null = null;
  /** Whether a whole programme has been heard, or enough of one before the hero went away. */
  told = false;
  /** Seconds since the programme began, and since the hero has walked out of reach. */
  private clock = 0;
  private lost = 0;
  /** The last few milliseconds of it. */
  readonly wave = new Float32Array(new ArrayBuffer(1024));

  constructor(private readonly sound: Sound) {}

  /** `speaking` is whether somebody else has the word. */
  update(w: World, dt: number, speaking: boolean): void {
    const near = w.status === 'playing' ? reception(w) : null;
    for (const s of w.stations) {
      const d = w.distance(s);
      if (d < FETCH) void this.fetch(s.id); else if (d > FETCH * 1.3 && this.tapes.get(s.id) !== 'coming') this.tapes.delete(s.id);
    }
    if (near && near.station.id !== this.on) { this.stop(); this.on = near.station.id; this.clock = 0; }
    if (!near) {
      if (this.on && this.clock > 20) this.told = true;
      // Whoever turns back at once has not missed the beginning.
      if (this.on && (this.lost += dt) > 4) { this.stop(); this.on = null; }
      this.heard = null;
      this.level = 0;
      this.mix(null, 0, 0, speaking);
      return;
    }
    this.lost = 0;
    const { station, strength } = near, programme = PROGRAMMES[station.id], quiet = station.quiet > 0;
    if (quiet) { this.stop(); this.clock = 0; } else { this.clock = (this.clock + dt) % programme.seconds; this.play(station.id); }
    if (this.clock > programme.cues.at(-1)!.to) this.told = true;
    const cue = quiet || strength < WORDS ? null : programme.cues.find((c) => this.clock >= c.from && this.clock < c.to) ?? null;
    this.heard = { id: station.id, dial: programme.dial, strength, quiet, cue };
    const dx = station.x - w.x, dz = station.z - w.z, d = Math.hypot(dx, dz);
    this.mix(quiet ? 'quiet' : 'on', strength, d < 1 ? 0 : (dx * Math.cos(w.yaw) - dz * Math.sin(w.yaw)) / d, speaking);
    this.level = quiet ? 0 : this.measure();
  }

  /** Leaves the air, when a chapter ends or starts over. */
  leave(): void {
    this.stop();
    this.on = this.heard = null;
    this.told = false;
    this.level = this.clock = 0;
    this.mix(null, 0, 0, false);
  }

  private async fetch(id: StationId): Promise<void> {
    const ctx = this.sound.context;
    if (!ctx || this.tapes.has(id)) return;
    this.tapes.set(id, 'coming');
    try {
      const answer = await fetch(`${import.meta.env.BASE_URL}stations/${PROGRAMMES[id].file}`);
      if (!answer.ok) throw new Error(answer.statusText);
      this.tapes.set(id, await ctx.decodeAudioData(untagged(await answer.arrayBuffer())));
    } catch { this.tapes.set(id, 'missing'); /* The suit still shows the words. */ }
  }

  private play(id: StationId): void {
    const ctx = this.sound.context, tape = this.tapes.get(id);
    if (this.source || !ctx || !tape || typeof tape === 'string') return;
    const s = (this.source = ctx.createBufferSource()), c = this.wire(ctx);
    s.buffer = tape;
    s.loop = true;
    s.loopEnd = PROGRAMMES[id].seconds;
    s.connect(c.high);
    s.start(0, this.clock);
  }

  private stop(): void {
    this.source?.stop();
    this.source?.disconnect();
    this.source = null;
  }

  /** The way of the sound through the set, built once. */
  private wire(ctx: AudioContext): Chain {
    if (this.chain) return this.chain;
    const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; }, filter = (type: BiquadFilterType, f: number, q: number) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const out = gain(1), pan = ctx.createStereoPanner(), low = filter('lowpass', 900, 0.6), high = filter('highpass', 500, 0.5), voice = gain(), fading = gain(1), hiss = gain(), crackle = filter('bandpass', 1500, 0.5), whistle = ctx.createOscillator(), tone = gain(), meter = ctx.createAnalyser();
    meter.fftSize = 256;
    high.connect(low).connect(fading).connect(voice).connect(pan).connect(out).connect(this.sound.bus!);
    fading.connect(meter);
    // Short waves come and go, because the sky that reflects them is never still.
    for (const [rate, depth] of [[0.13, 0.2], [0.31, 0.13], [0.07, 0.12]]) { const o = ctx.createOscillator(), g = gain(depth); o.frequency.value = rate; o.connect(g).connect(fading.gain); o.start(); }
    const noise = ctx.createBufferSource(), n = ctx.sampleRate * 5, buffer = ctx.createBuffer(1, n, ctx.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = Math.random() * 0.5 - 0.25;
    // Lightning, somewhere on the same half of the world.
    for (let k = 0; k < 55; k++) { const at = Math.floor(Math.random() * (n - 900)), loud = Math.random() ** 2; for (let i = 0; i < 900; i++) data[at + i] += (Math.random() * 2 - 1) * loud * Math.exp(-i / 130); }
    noise.buffer = buffer;
    noise.loop = true;
    noise.connect(crackle).connect(hiss).connect(pan);
    noise.start();
    whistle.connect(tone).connect(pan);
    whistle.start();
    return (this.chain = { out, pan, low, high, voice, fading, static: hiss, crackle, whistle, tone, meter });
  }

  /** `side` is -1 for left and 1 for right. */
  private mix(what: 'on' | 'quiet' | null, strength: number, side: number, speaking: boolean): void {
    const ctx = this.sound.context;
    if (!ctx || (!this.chain && !what)) return;
    const c = this.wire(ctx), to = (p: AudioParam, v: number, t = 0.12) => p.setTargetAtTime(v, ctx.currentTime, t), s = strength;
    (this.sound as { yield?: (near: number) => void }).yield?.(what === 'on' ? Math.min(1, s * 1.6) : 0);
    to(c.out.gain, !what ? 0 : speaking ? POLITE : 1, 0.2);
    to(c.pan.pan, side * 0.55);
    to(c.voice.gain, what === 'on' ? 1.5 * s ** 1.5 : 0, what === 'on' ? 0.15 : 0.02);
    // The better it comes in, the wider the band that gets through.
    to(c.low.frequency, 700 + 4600 * s ** 2);
    to(c.high.frequency, 620 - 470 * s);
    // Static is loudest just before the voice is found, and a bolt leaves nothing else.
    to(c.static.gain, what === 'quiet' ? 0.3 * s : what ? 0.34 * Math.min(1, s * 5) * (1 - s) ** 1.2 + 0.018 : 0);
    to(c.crackle.frequency, 1100 + 1500 * s);
    // Two waves that are not quite the same beat against each other. The whistle falls until they are one.
    to(c.whistle.frequency, 45 + 2300 * (1 - s) ** 1.7 + 14 * Math.sin(ctx.currentTime * 1.9));
    to(c.tone.gain, what === 'on' ? 0.034 * Math.min(1, s * 6) * Math.max(0, 1 - s * 1.25) : 0);
  }

  private measure(): number {
    if (!this.chain || !this.source) return 0;
    this.chain.meter.getFloatTimeDomainData(this.wave);
    let sum = 0;
    for (const v of this.wave) sum += v * v;
    return Math.min(1, Math.sqrt(sum / this.wave.length) * 3.6);
  }
}

