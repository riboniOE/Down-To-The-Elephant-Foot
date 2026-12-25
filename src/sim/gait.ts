/** How far the weight of a step presses something down, 0 to 1, so many seconds after the foot came down. It is lowest after `slow` seconds. */
export function tread(since: number, slow: number): number { return (since / slow) * Math.exp(1 - since / slow); }
