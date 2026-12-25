import type { Sound } from './audio';
import type { Line } from './story';
import { voiceKey } from './voiceKey';
import index from './voices.json';

/** Where a recording lies: number of the pack, first byte, bytes, and seconds it lasts. */
type Clip = [pack: number, from: number, size: number, seconds: number];
const INDEX = index as unknown as Record<string, { packs: string[]; clips: Record<string, Clip> }>;
/** What the suit says about creatures, weapons and its battery, in every chapter. */
const COMMON = 'common';

/** Some places that keep files write a tag (ID3) in front of the sound, which would shift every line. This takes it off again. */
export function untagged(data: ArrayBuffer): ArrayBuffer {
  const b = new Uint8Array(data);
  if (b.length < 10 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return data;
  return data.slice(10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9]) + (b[5] & 0x10 ? 10 : 0));
}

/** Speaks the lines. The recordings of a chapter come in a few packs, loaded while it is played. A line whose pack is not there yet is only written. */
export class Voices {
  private readonly packs = new Map<string, ArrayBuffer>();
  private chapter = '';
  private stopLoading = new AbortController();
  private source: AudioBufferSourceNode | null = null;
  private fade: GainNode | null = null;
  /** Counts the lines, so that one that is decoded too late stays silent. */
  private turn = 0;
  /** A line is being decoded and will be heard in a moment. */
  private coming = false;
  get speaking(): boolean { return this.coming || !!this.source; }
  private loud = 1;

  constructor(private readonly sound: Sound) {}

  /** 0 to 1. At 0 nothing is loaded either. */
  get volume(): number { return this.loud; }
  set volume(v: number) {
    const was = this.loud;
    this.loud = v;
    if (this.fade && this.sound.context) this.fade.gain.setTargetAtTime(v, this.sound.context.currentTime, 0.03);
    if (!v) this.quiet();
    if (!was && v && this.chapter) void this.load();
  }

  open(chapter: string): void {
    if (chapter === this.chapter) return;
    this.chapter = chapter;
    for (const name of this.packs.keys()) if (!INDEX[COMMON]?.packs.includes(name)) this.packs.delete(name);
    if (this.loud) void this.load();
  }

  private async load(): Promise<void> {
    this.stopLoading.abort();
    const { signal } = (this.stopLoading = new AbortController());
    // One after another, in the order in which they are needed.
    for (const name of [this.chapter, COMMON].flatMap((c) => INDEX[c]?.packs ?? [])) {
      if (this.packs.has(name)) continue;
      try {
        const answer = await fetch(`${import.meta.env.BASE_URL}voices/${name}`, { signal });
        if (!answer.ok) continue;
        const data = await answer.arrayBuffer();
        if (signal.aborted) return;
        this.packs.set(name, untagged(data));
      } catch { if (signal.aborted) return; /* Without a connection the lines are only written. */ }
    }
  }

  /** Says a line, in place of the one before. Returns how many seconds it takes, or 0 if it is only written. */
  say({ who, text, aloud }: Line): number {
    this.quiet();
    const ctx = this.sound.context, key = voiceKey(who, aloud ?? text);
    const home = INDEX[this.chapter]?.clips[key] ? this.chapter : COMMON, clip = INDEX[home]?.clips[key];
    const pack = clip && this.packs.get(INDEX[home].packs[clip[0]]);
    if (!ctx || ctx.state !== 'running' || !pack || !this.loud || this.sound.muted) return 0;
    const [, from, size, seconds] = clip, turn = this.turn;
    this.coming = true;
    ctx.decodeAudioData(pack.slice(from, from + size)).then((buffer) => {
      if (turn !== this.turn) return;
      this.coming = false;
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buffer;
      g.gain.value = this.loud;
      s.connect(g).connect(this.sound.speech!);
      s.onended = () => { g.disconnect(); if (s === this.source) { this.source = this.fade = null; this.sound.duck(false); } };
      s.start();
      this.source = s;
      this.fade = g;
      this.sound.duck(true);
    }, () => { if (turn === this.turn) this.coming = false; /* A recording that cannot be read stays silent. */ });
    return seconds;
  }

  /** Breaks off whoever is speaking. */
  quiet(): void {
    this.turn++;
    this.coming = false;
    const { source, fade } = this, ctx = this.sound.context;
    if (!source || !fade || !ctx) return;
    fade.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    source.stop(ctx.currentTime + 0.12);
    this.source = this.fade = null;
    this.sound.duck(false);
  }
}
