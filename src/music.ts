import type { Sound } from './audio';
import index from './music.json';
import { fetched } from './recordings';

/** What is going on: walking under the open sky, underground or in the returning night, or being hunted. */
export type Mood = 'day' | 'deep' | 'danger';
/**
 * A song is a row of phrases. Each begins and ends in silence and lasts longer than `step`, the seconds until the next one
 * begins, so they flow into each other wherever the game starts, stops or changes the song.
 */
export interface Song { step: number; files: string[] }
/** Short pieces for one moment. A bigger one takes the place of a smaller one, never the other way round. */
const TONES = { task: 1, checkpoint: 2, mission: 3, title: 4, chapter: 4, dead: 4 };
export type Tone = keyof typeof TONES;

/** How loud each song is played, and how long the wind has the Zone to itself after its last phrase. */
const LOUD: Record<Mood, number> = { day: 1.15, deep: 1.25, danger: 1.1 }, REST: Record<Mood, number> = { day: 28, deep: 20, danger: 0 };
const TONE_LOUD = 0.95;

/** Plays the music. Only one or two phrases are in memory at a time. */
export class Music {
  readonly songs: Record<Mood, Song> = { ...index.songs };
  private readonly at: Record<Mood, number> = { day: 0, deep: 0, danger: 0 };
  private readonly kept = new Map<string, Promise<ArrayBuffer | null>>();
  private bed: GainNode | null = null;
  private playing: { source: AudioBufferSourceNode; gain: GainNode }[] = [];
  private mood: Mood | null = null;
  private due = 0;
  /** Counts the changes of song, so that a phrase that arrives too late stays silent. */
  private turn = 0;
  private coming = false;
  private tone: { rank: number; until: number; stop: () => void } | null = null;
  private loud = 1;
  /** 0 to 1: how near something is that plays music of its own, such as a radio. The song makes room for it. */
  near = 0;

  constructor(private readonly sound: Sound) {}

  /** 0 to 1. At 0 no song is loaded either. The short tones are not part of it. */
  get volume(): number { return this.loud; }
  set volume(v: number) {
    this.loud = v;
    if (!v) this.change(null);
  }

  /** The test version can put another main song here. */
  set main(song: Song) {
    this.songs.day = song;
    this.at.day = 0;
    if (this.mood === 'day') this.change(null);
  }

  /** Fetches what must be there at once when it is needed. */
  async load(): Promise<void> {
    for (const name of [...Object.values(index.tones), ...this.songs.danger.files]) await this.file(name);
  }
  private file(name: string): Promise<ArrayBuffer | null> {
    let data = this.kept.get(name);
    if (!data) this.kept.set(name, data = fetched(`music/${name}`));
    return data;
  }

  /** Every frame of the game. Without a mood the song fades out. */
  play(mood: Mood | null): void {
    const ctx = this.sound.context;
    if (!ctx) return;
    if (!this.loud) mood = null;
    if (mood !== this.mood) this.change(mood);
    if (!mood) return;
    const now = ctx.currentTime;
    if (!this.bed) { this.bed = ctx.createGain(); this.bed.gain.value = 0; this.bed.connect(this.sound.output!); }
    this.bed.gain.setTargetAtTime(this.loud * (1 - 0.97 * Math.min(1, this.near)) * (this.tone && now < this.tone.until ? 0.2 : 1), now, 0.35);
    if (!this.coming && !this.sound.muted && now > this.due - 5) void this.next(ctx, mood);
  }

  private change(mood: Mood | null): void {
    const now = this.sound.context?.currentTime ?? 0, quick = mood === 'danger' ? 0.5 : 1.4;
    for (const { source, gain } of this.playing) { gain.gain.setTargetAtTime(0, now, quick); source.stop(now + quick * 6); }
    this.playing = [];
    // After a fight there is a moment to breathe.
    this.due = now + (mood === 'danger' ? 0 : this.mood === 'danger' ? 7 : 2.5);
    this.mood = mood;
    this.turn++;
    this.coming = false;
  }

  private async next(ctx: AudioContext, mood: Mood): Promise<void> {
    const { turn } = this, { files, step } = this.songs[mood], n = this.at[mood] % files.length;
    this.coming = true;
    const data = await (mood === 'danger' ? this.file(files[n]) : fetched(`music/${files[n]}`));
    // Unpacking uses the data up, and the fight music is needed again.
    const buffer = data && await ctx.decodeAudioData(data.slice(0)).catch(() => null);
    if (turn !== this.turn) return;
    this.coming = false;
    if (!buffer) { this.due = ctx.currentTime + 30; return; }
    const source = ctx.createBufferSource(), gain = ctx.createGain(), start = Math.max(this.due, ctx.currentTime + 0.03), one = { source, gain };
    source.buffer = buffer;
    gain.gain.value = LOUD[mood];
    source.connect(gain).connect(this.bed!);
    source.onended = () => { gain.disconnect(); this.playing = this.playing.filter((p) => p !== one); };
    source.start(start);
    this.playing.push(one);
    this.at[mood] = n + 1;
    this.due = start + step + (n + 1 === files.length ? REST[mood] * (0.8 + Math.random() * 0.4) : 0);
  }

  /** A short piece for something the player has done. Returns false if it cannot be heard, so that something else can take its place. */
  ring(name: Tone, delay = 0): boolean {
    const ctx = this.sound.context, data = this.kept.get(index.tones[name]);
    if (!ctx || !data) return false;
    const now = ctx.currentTime, rank = TONES[name];
    if (this.tone && now < this.tone.until && this.tone.rank >= rank) return true;
    this.tone?.stop();
    const gain = ctx.createGain(), source = ctx.createBufferSource();
    let over = false;
    const mine = this.tone = { rank, until: now + delay + 1, stop: () => { over = true; gain.gain.setTargetAtTime(0, ctx.currentTime, 0.12); } };
    gain.gain.value = TONE_LOUD;
    gain.connect(this.sound.output!);
    void data.then((d) => d && ctx.decodeAudioData(d.slice(0))).then((buffer) => {
      if (!buffer || over) return;
      source.buffer = buffer;
      source.connect(gain);
      source.onended = () => gain.disconnect();
      const start = Math.max(now + delay, ctx.currentTime);
      source.start(start);
      // Its last notes ring on while the song comes back.
      mine.until = start + buffer.duration * 0.8;
    }, () => { /* A piece that cannot be read stays silent. */ });
    return true;
  }
}
