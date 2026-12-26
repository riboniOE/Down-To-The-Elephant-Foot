import type { LevelSource, MapData } from './level/city';
import { PRIPYAT } from './level/pripyat';
import { PRIPYAT_MAP } from './level/pripyatMap';
import { PLANT } from './level/plant';
import plantMap from './level/plant-map.json';
import { DEFENCE } from './level/defence';
import { DOME } from './level/dome';
import { END } from './level/end';
import { INSIDE, NO_MAP } from './level/inside';
import { ROAD } from './level/road';
import { ROAD_MAP } from './level/roadMap';
import { SEWER } from './level/sewer';
import { JUPITER } from './level/jupiter';
import { YANIV } from './level/yaniv';
import { JUPITER_STORY } from './story/jupiter';
import { YANIV_STORY } from './story/yaniv';
import { PIPE } from './level/pipe';
import { DUGA } from './level/duga';
import dugaMap from './level/duga-map.json';
import { FIVE } from './level/five';
import { WALK } from './level/walk';
import walkMap from './level/walk-map.json';
import { DUGA_STORY, PIPE_STORY } from './story/duga';
import { FIVE_STORY, WALK_STORY } from './story/five';
import { CITY_STORY, INSIDE_STORY, PLANT_STORY, ROAD_STORY, SEWER_STORY, type Story } from './story';
import { DEFENCE_STORY } from './story/defence';
import { DOME_STORY } from './story/dome';
import { END_STORY } from './story/end';

export interface Chapter {
  /** Never changes, because browsers remember it. */
  id: 'city' | 'jupiter' | 'sewer' | 'yaniv' | 'road' | 'pipe' | 'duga' | 'five' | 'walk' | 'plant' | 'inside' | 'defence' | 'dome' | 'end';
  /** "Part II: Jupiter Factory", as players read it: "Chapter 7" is the whole game, in its series. The number comes from the place in the list below. */
  title: string;
  source: LevelSource;
  map: MapData;
  story: Story;
  /** What is played before the player gets the controls: the helicopter flight, or the hero on a ladder going down or coming up. */
  opening?: 'flight' | 'down' | 'up';
  /** Leads straight into the next chapter, without the menu. */
  flows?: boolean;
  /** The second half of the chapter before it, and shares its number. */
  goesOn?: boolean;
  /** Where the story goes on after a choice, if not in the next chapter of the list. */
  leads?: { give: Chapter['id']; keep: Chapter['id'] };
  /** The story ends here. */
  last?: boolean;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/** In the order they are played. To add a chapter, put it where it belongs: numbers and saved progress follow. */
export const CHAPTERS: Chapter[] = ([
  { id: 'city', source: PRIPYAT, map: PRIPYAT_MAP, story: CITY_STORY, opening: 'flight', flows: true },
  { id: 'jupiter', source: JUPITER, map: NO_MAP, story: JUPITER_STORY, flows: true },
  { id: 'sewer', source: SEWER, map: NO_MAP, story: SEWER_STORY, opening: 'down', flows: true },
  { id: 'yaniv', source: YANIV, map: NO_MAP, story: YANIV_STORY, opening: 'up', flows: true },
  { id: 'road', source: ROAD, map: ROAD_MAP, story: ROAD_STORY, flows: true },
  { id: 'pipe', source: PIPE, map: NO_MAP, story: PIPE_STORY, opening: 'down', flows: true },
  { id: 'duga', source: DUGA, map: dugaMap as MapData, story: DUGA_STORY, opening: 'up', flows: true, goesOn: true },
  { id: 'five', source: FIVE, map: NO_MAP, story: FIVE_STORY, flows: true },
  { id: 'walk', source: WALK, map: walkMap as MapData, story: WALK_STORY, flows: true, goesOn: true },
  { id: 'plant', source: PLANT, map: plantMap as MapData, story: PLANT_STORY, flows: true },
  { id: 'inside', source: INSIDE, map: NO_MAP, story: INSIDE_STORY, flows: true, leads: { give: 'defence', keep: 'end' } },
  { id: 'defence', source: DEFENCE, map: NO_MAP, story: DEFENCE_STORY, flows: true },
  { id: 'dome', source: DOME, map: NO_MAP, story: DOME_STORY, last: true },
  { id: 'end', source: END, map: NO_MAP, story: END_STORY, last: true },
] satisfies Omit<Chapter, 'title'>[]).map((c: Omit<Chapter, 'title'>, i, all: Omit<Chapter, 'title'>[]) => {
  // Two chapters have the same number, because only one of them is ever played.
  const n = c.id === 'end' ? all.findIndex((o) => o.id === 'defence') : i;
  return { ...c, title: `Part ${ROMAN[n - all.slice(0, n + 1).filter((o) => o.goesOn).length]}: ${c.source.name}` };
});

/** The chapter that comes after this one, or -1 at the end of the story. */
export function after(index: number, ending: 'give' | 'keep' | null): number {
  const { leads, last } = CHAPTERS[index];
  if (last) return -1;
  if (leads) return CHAPTERS.findIndex((c) => c.id === leads[ending ?? 'give']);
  return index + 1 < CHAPTERS.length ? index + 1 : -1;
}

/** Until the sewers were built, only the number of the chapter was remembered. */
const NUMBERS: (Chapter['id'])[] = ['city', 'road', 'plant', 'inside'];

/** Which chapter to offer first. `id` is what browsers remember now, `number` what they remembered before. */
export function remembered(id: string | null, number: string | null): number {
  const found = CHAPTERS.findIndex((c) => c.id === (id ?? NUMBERS[Number(number)]));
  return Math.max(0, found);
}
