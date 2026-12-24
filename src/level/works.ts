/** Furniture of the Jupiter factory and of Yaniv station: what there is, and how much room it takes. Drawn in render/works.ts. */
export type WorksKind =
  // The factory.
  | 'bench' | 'belt' | 'overhead' | 'robot' | 'table' | 'counter' | 'instruments' | 'shelf' | 'basins' | 'showers' | 'grating' | 'yard' | 'bigdoor' | 'slogan'
  // The station.
  | 'rails' | 'wreck' | 'berths' | 'coach' | 'waitbench' | 'clock' | 'speaker' | 'frame' | 'mouth' | 'edge' | 'ring' | 'coachend';

/** Length, width and height. Things that are left out block nothing. */
export const WORKS_SOLID: Partial<Record<WorksKind, [long: number, wide: number, high: number]>> = {
  bench: [4, 1.1, 0.95], belt: [12, 1.1, 0.95], table: [2, 0.9, 0.78], counter: [6, 0.8, 1.1], instruments: [2.6, 1, 1], shelf: [2.4, 0.6, 2], basins: [4, 0.6, 0.9],
  wreck: [16, 7, 6.6], berths: [1.2, 1.9, 2.4], coach: [24, 3, 3.9], waitbench: [2.2, 0.6, 0.5], frame: [3.4, 0.8, 1.3],
};
export const WORKS_ROUND: Partial<Record<WorksKind, number>> = { robot: 0.8 };
