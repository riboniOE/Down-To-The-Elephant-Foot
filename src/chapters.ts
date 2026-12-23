import type { LevelSource, MapData } from './level/city';
import { PRIPYAT } from './level/pripyat';
import pripyatMap from './level/pripyat-map.json';
import { ROAD } from './level/road';
import roadMap from './level/road-map.json';
import { CITY_STORY, ROAD_STORY, type Story } from './story';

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
];
