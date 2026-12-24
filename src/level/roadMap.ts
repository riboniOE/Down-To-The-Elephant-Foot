import type { MapData } from './city';
import road from './road-map.json';
import rails from './rails-map.json';

/** The road to the power plant, together with the railway that leads there from Yaniv station. */
export const ROAD_MAP: MapData = {
  source: road.source,
  buildings: [...road.buildings, ...rails.buildings.map((b) => ({ ...b, id: b.id + 1000 }))],
  roads: [...road.roads, ...rails.roads],
  rails: [...road.rails, ...rails.rails],
  paving: road.paving as MapData['paving'],
  details: road.details,
  // The heights of the road are part of the larger grid.
  heights: rails.heights,
};
