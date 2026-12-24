import type { MapData } from './city';
import town from './pripyat-map.json';
import outskirts from './outskirts-map.json';

/** The town of chapter one, together with the road that leads in and the west with the Jupiter factory. */
export const PRIPYAT_MAP: MapData = {
  source: town.source,
  buildings: [...town.buildings, ...outskirts.buildings],
  roads: [...town.roads, ...outskirts.roads],
  rails: outskirts.rails,
  paving: town.paving,
  details: [...town.details, ...outskirts.details],
  // The heights of the town are part of the larger grid.
  heights: outskirts.heights,
};
