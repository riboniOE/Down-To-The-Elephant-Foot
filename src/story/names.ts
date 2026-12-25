/** Sapper has never heard of the six. Until one of them says a name, the screen only shows what Sapper sees. */
import type { Friend } from '../sim/friends';
import type { Line } from '../story';

export const SEEN: Record<Friend, string> = {
  pavel: 'Tall figure', oksana: 'Birch with a wristwatch', marko: 'Figure with headphones',
  taras: 'The wall that breathes', nina: 'Night hag with a camera', doctor: 'Man in a white coat',
};
const NAMES: [kind: Friend, name: RegExp][] = [['pavel', /\bPavel\b/], ['oksana', /\bOksana\b/], ['marko', /\bMarko\b/], ['taras', /\bTaras\b/], ['nina', /\bNina\b/]];

/** Whose name can be heard or read in this line. Only the doctor himself can say that he is the doctor of these six. */
export const told = (line: Line): Friend[] => [
  ...NAMES.filter(([, name]) => name.test(line.text)).map(([kind]) => kind),
  ...line.by === 'doctor' && /\bthe doctor\b/i.test(line.text) ? ['doctor' as const] : [],
];
/** What stands above a line. */
export const speaker = (line: Line, known: ReadonlySet<Friend>): string => (line.by && !known.has(line.by) ? SEEN[line.by].toUpperCase() : line.who);
