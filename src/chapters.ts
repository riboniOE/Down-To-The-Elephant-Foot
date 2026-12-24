import type { LevelSource, MapData } from './level/city';
import { PRIPYAT } from './level/pripyat';
import { PRIPYAT_MAP } from './level/pripyatMap';
import { PLANT } from './level/plant';
import plantMap from './level/plant-map.json';
import { INSIDE, NO_MAP } from './level/inside';
import { ROAD } from './level/road';
import roadMap from './level/road-map.json';
import { SEWER } from './level/sewer';
import { JUPITER } from './level/jupiter';
import { YANIV } from './level/yaniv';
import { JUPITER_STORY } from './story/jupiter';
import { YANIV_STORY } from './story/yaniv';
import { CITY_STORY, INSIDE_STORY, PLANT_STORY, ROAD_STORY, SEWER_STORY, type Story } from './story';

export interface Chapter {
  /** Never changes, because browsers remember it. */
  id: 'city' | 'jupiter' | 'sewer' | 'yaniv' | 'road' | 'plant' | 'inside';
  /** "Chapter II: Under the Wheel". The number comes from the place in the list below. */
  title: string;
  source: LevelSource;
  map: MapData;
  story: Story;
  /** What is played before the player gets the controls: the helicopter flight, or the hero on a ladder going down or coming up. */
  opening?: 'flight' | 'down' | 'up';
  /** Leads straight into the next chapter, without the menu. */
  flows?: boolean;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/** In the order they are played. To add a chapter, put it where it belongs: numbers and saved progress follow. */
export const CHAPTERS: Chapter[] = ([
  { id: 'city', source: PRIPYAT, map: PRIPYAT_MAP, story: CITY_STORY, opening: 'flight', flows: true },
  { id: 'jupiter', source: JUPITER, map: NO_MAP, story: JUPITER_STORY, flows: true },
  { id: 'sewer', source: SEWER, map: NO_MAP, story: SEWER_STORY, opening: 'down', flows: true },
  { id: 'yaniv', source: YANIV, map: NO_MAP, story: YANIV_STORY, opening: 'up', flows: true },
  { id: 'road', source: ROAD, map: roadMap as MapData, story: ROAD_STORY, opening: 'up' },
  { id: 'plant', source: PLANT, map: plantMap as MapData, story: PLANT_STORY },
  { id: 'inside', source: INSIDE, map: NO_MAP, story: INSIDE_STORY },
] satisfies Omit<Chapter, 'title'>[]).map((c, i) => ({ ...c, title: `Chapter ${ROMAN[i]}: ${c.source.name}` }));

/** Until the sewers were built, only the number of the chapter was remembered. */
const NUMBERS: (Chapter['id'])[] = ['city', 'road', 'plant', 'inside'];

/** Which chapter to offer first. `id` is what browsers remember now, `number` what they remembered before. */
export function remembered(id: string | null, number: string | null): number {
  const found = CHAPTERS.findIndex((c) => c.id === (id ?? NUMBERS[Number(number)]));
  return Math.max(0, found);
}
