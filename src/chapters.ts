import type { LevelSource, MapData } from './level/city';
import { PRIPYAT } from './level/pripyat';
import pripyatMap from './level/pripyat-map.json';
import { PLANT } from './level/plant';
import plantMap from './level/plant-map.json';
import { INSIDE, NO_MAP } from './level/inside';
import { ROAD } from './level/road';
import roadMap from './level/road-map.json';
import { CITY_STORY, INSIDE_STORY, PLANT_STORY, ROAD_STORY, type Story } from './story';

export interface Chapter {
  source: LevelSource;
  map: MapData;
  story: Story;
  /** Begins with the helicopter flight. */
  flight: boolean;
}

export const CHAPTERS: Chapter[] = [
  { source: PRIPYAT, map: pripyatMap as MapData, story: CITY_STORY, flight: true },
  { source: ROAD, map: roadMap as MapData, story: ROAD_STORY, flight: false },
  { source: PLANT, map: plantMap as MapData, story: PLANT_STORY, flight: false },
  { source: INSIDE, map: NO_MAP, story: INSIDE_STORY, flight: false },
];
