import index from './sounds.json';
import { untagged } from './voices';

/** A recording that is ready to be heard. `start` is where the silence that encoders put in front ends, in seconds. */
export interface Take { buffer: AudioBuffer; start: number }

/** Where a take lies: number of the pack, first byte, bytes. */
type Clip = [pack: number, from: number, size: number];
const CLIPS = index.clips as unknown as Record<string, Clip[]>;

/** Loads a file with sound in it, or nothing if there is no connection. */
export async function fetched(path: string): Promise<ArrayBuffer | null> {
  try {
    const answer = await fetch(`${import.meta.env.BASE_URL}${path}`);
    return answer.ok ? untagged(await answer.arrayBuffer()) : null;
  } catch { return null; }
}

/** The first moment that can be heard. */
function onset(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0), end = Math.min(data.length, buffer.sampleRate * 0.2);
  for (let i = 0; i < end; i++) if (Math.abs(data[i]) > 0.004) return Math.max(0, i / buffer.sampleRate - 0.001);
  return 0;
}

/**
 * The recorded effects: weapons, creatures and the air of the Zone. They come in a few packs, one after another, and each
 * take is unpacked when it is needed for the first time.
 */
export class Recordings {
  private readonly packs: (ArrayBuffer | null)[] = index.packs.map(() => null);
  private readonly takes = new Map<Clip, Promise<Take | null>>();
  private readonly last = new Map<string, number>();

  constructor(private readonly ctx: BaseAudioContext) {}

  async load(): Promise<void> {
    for (const [i, name] of index.packs.entries()) {
      this.packs[i] = await fetched(`sounds/${name}`);
      // A shot must not wait for its sound.
      if (!i && this.packs[0]) for (const clips of Object.values(CLIPS)) for (const c of clips) if (!c[0]) void this.unpack(c);
    }
  }

  /** One of the takes of a sound, never the same twice in a row. Null while it is not loaded, or if there is no such sound. */
  take(name: string): Promise<Take | null> | null {
    const clips = CLIPS[name];
    if (!clips || !this.packs[clips[0][0]]) return null;
    const before = this.last.get(name) ?? -1;
    let n = Math.floor(Math.random() * (before < 0 || clips.length < 2 ? clips.length : clips.length - 1));
    if (before >= 0 && clips.length > 1 && n >= before) n++;
    this.last.set(name, n);
    return this.unpack(clips[n]);
  }

  private unpack(clip: Clip): Promise<Take | null> {
    let take = this.takes.get(clip);
    if (!take) {
      const [pack, from, size] = clip;
      take = this.ctx.decodeAudioData(this.packs[pack]!.slice(from, from + size)).then((buffer) => ({ buffer, start: onset(buffer) }), () => null);
      this.takes.set(clip, take);
    }
    return take;
  }
}
