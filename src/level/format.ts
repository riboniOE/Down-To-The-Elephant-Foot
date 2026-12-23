/**
 * Levels are drawn as text, one character per 3 x 3 metre cell (see pripyat.ts).
 * Every cell is a vertical column: solid ground up to `floor`, open space, and
 * optionally a slab of building from `ceil` to `top` overhead.
 */
export const CELL = 3;

export type Surface =
  | 'panel' | 'concrete' | 'fence' | 'asphalt' | 'grass' | 'paving'
  | 'lino' | 'plaster' | 'sludge' | 'roof';

export interface Cell {
  floor: number;
  /** null means open sky. */
  ceil: number | null;
  /** Top of the building above an indoor cell. */
  top: number;
  solid: boolean;
  /** Brightness of the cell, 1 is outdoors. */
  light: number;
  side: Surface;
  ground: Surface;
  slab: Surface;
}

export type EntityKind =
  | 'player' | 'monster' | 'anomaly' | 'artefact' | 'medkit' | 'ammo' | 'iodine'
  | 'power' | 'note' | 'tree' | 'car' | 'lamp' | 'barrel' | 'door' | 'exit';

export interface Entity { kind: EntityKind; col: number; row: number; x: number; z: number }

export interface RadiationZone { col: number; row: number; radius: number; rate: number }

export interface LevelSource {
  name: string;
  map: string[];
  radiation: RadiationZone[];
  /** Cells where more creatures arrive once the artefact is taken. */
  ambush: [col: number, row: number][];
  notes: { title: string; text: string }[];
}

export interface Level {
  source: LevelSource;
  cols: number;
  rows: number;
  cells: Cell[];
  entities: Entity[];
}

const open = (ground: Surface, over: Partial<Cell> = {}): Cell => ({
  floor: 0, ceil: null, top: 0, solid: false, light: 1,
  side: 'concrete', ground, slab: 'concrete', ...over,
});
const wall = (side: Surface, height: number): Cell => ({
  floor: height, ceil: null, top: height, solid: true, light: 1,
  side, ground: 'roof', slab: side,
});
const stair = (n: number): Cell =>
  open('concrete', { floor: -0.5 * n, ceil: 3.6 - 0.5 * n, top: 5, light: 0.6 });

const TERRAIN: Record<string, () => Cell> = {
  '#': () => wall('panel', 15),
  H: () => wall('concrete', 5),
  F: () => wall('fence', 2.7),
  '.': () => open('asphalt'),
  ',': () => open('grass'),
  ':': () => open('paving'),
  W: () => open('sludge', { floor: -0.3 }),
  _: () => open('lino', { ceil: 3.2, top: 15, light: 0.6, slab: 'panel', side: 'plaster' }),
  s: () => open('concrete', { ceil: 4, top: 5, light: 0.6 }),
  '1': () => stair(1), '2': () => stair(2), '3': () => stair(3),
  '4': () => stair(4), '5': () => stair(5), '6': () => stair(6),
};

const ENTITIES: Record<string, EntityKind> = {
  '@': 'player', m: 'monster', a: 'anomaly', A: 'artefact', k: 'medkit', b: 'ammo',
  i: 'iodine', p: 'power', n: 'note', t: 'tree', c: 'car', l: 'lamp', w: 'barrel',
  D: 'door', u: 'exit',
};

export function parseLevel(source: LevelSource): Level {
  const { map } = source;
  const rows = map.length;
  const cols = map[0].length;
  const cells: Cell[] = [];
  const entities: Entity[] = [];

  /** Things stand on the same ground as the nearest plain open cell beside them. */
  const groundFor = (col: number, row: number): Cell => {
    for (let d = 1; d < 5; d++) {
      for (const [dc, dr] of [[-d, 0], [d, 0], [0, -d], [0, d]]) {
        const make = TERRAIN[map[row + dr]?.[col + dc]];
        const cell = make?.();
        if (cell && !cell.solid) return cell;
      }
    }
    throw new Error(`No ground next to ${col},${row}`);
  };

  map.forEach((line, row) => {
    if (line.length !== cols) throw new Error(`Row ${row} is ${line.length} wide, expected ${cols}`);
    [...line].forEach((ch, col) => {
      const terrain = TERRAIN[ch];
      if (terrain) { cells.push(terrain()); return; }
      const kind = ENTITIES[ch];
      if (!kind) throw new Error(`Unknown map character "${ch}" at ${col},${row}`);
      if (kind === 'door') cells.push(TERRAIN.s());
      else if (kind === 'exit') cells.push(stair(6));
      else cells.push(groundFor(col, row));
      entities.push({ kind, col, row, x: (col + 0.5) * CELL, z: (row + 0.5) * CELL });
    });
  });
  return { source, cols, rows, cells, entities };
}
