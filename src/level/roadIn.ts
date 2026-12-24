import type { Bank } from './ground';
import { along, type Spot } from './shapes';

/** The road into the town, from the junction by the stone sign over the railway bridge to the checkpoint. */
export const ROAD_IN: Spot[] = [[1403.5, 2072.6], [1381.9, 2037.6], [1201.3, 1774.9], [1130, 1668.6], [882.3, 1325.9], [836.7, 1258.2], [749.3, 1126.8], [632.2, 956.4], [496.6, 751.9], [480, 721.2]];
/** Metres to the checkpoint. */
export const LONG = 1637;
/** A place on that road; `side` is metres to the right for someone walking into the town. */
export const walk = (s: number, side = 0): Spot => along(ROAD_IN, s, -side);

/** Metres along the road to where the bank of the bridge begins to rise. */
export const RISE = LONG - 851;
/** The same bridge as in the Red Forest, seen from its other end. */
export const BANK: Bank = {
  line: ROAD_IN,
  rise: [[RISE, 0], [RISE + 121, 7], [RISE + 215, 7], [RISE + 335, 0]],
  gap: [RISE + 130, RISE + 206],
  half: 8.5,
};
export const RAILINGS: [number, number] = [RISE + 117, RISE + 219];
