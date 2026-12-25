import { FRIENDS, type Friend } from '../sim/friends';
import { FRIEND, Phantom } from './ghosts';
import { doctorLight, markoLight, ninaLight, oksanaLight, pavelLight, tarasLight } from './ghostShapes';

const SHAPES = { pavel: pavelLight, oksana: oksanaLight, marko: markoLight, taras: tarasLight, nina: ninaLight, doctor: doctorLight };
const SIZE: Record<Friend, number> = { pavel: 1.03, oksana: 0.97, marko: 0.96, taras: 1.1, nina: 0.92, doctor: 1 };

/** One of the six who went in with Vera, as a person made of light. Each of them still has what they were known by. */
export class Spirit extends Phantom {
  constructor(readonly kind: Friend) {
    super(SHAPES[kind], FRIEND, FRIENDS.indexOf(kind) * 1.7);
    this.root.scale.setScalar(SIZE[kind]);
    this.reach(0);
  }

  /** 0 to 1: the right arm reaches out in front. */
  reach(k: number): void { this.arm(-1.25 + 1.3 * k); }
}

/** All six, the doctor last: he was always the last one to go to sleep. */
export const buildSpirits = (): Spirit[] => FRIENDS.map((kind) => new Spirit(kind));
