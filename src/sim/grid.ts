import { CELL, type Cell, type Level } from '../level/format';

export interface Circle { x: number; z: number; r: number }
export interface RayHit { t: number; x: number; y: number; z: number; nx: number; ny: number; nz: number }

/** Walking, seeing and path-finding on a level. No graphics in here. */
export class Grid {
  /** Cell index of a door that is currently shut. */
  closedDoor = -1;
  readonly obstacles: Circle[] = [];

  constructor(readonly level: Level) {}

  index(col: number, row: number): number { return row * this.level.cols + col; }

  at(col: number, row: number): Cell | undefined {
    if (col < 0 || row < 0 || col >= this.level.cols || row >= this.level.rows) return undefined;
    return this.level.cells[this.index(col, row)];
  }

  cellIndexAt(x: number, z: number): number {
    return this.index(Math.floor(x / CELL), Math.floor(z / CELL));
  }

  floorAt(x: number, z: number): number {
    const cell = this.at(Math.floor(x / CELL), Math.floor(z / CELL));
    return cell && !cell.solid ? cell.floor : 0;
  }

  blocked(col: number, row: number, feet: number): boolean {
    const cell = this.at(col, row);
    return !cell || cell.solid || cell.floor - feet > 0.6 || this.index(col, row) === this.closedDoor;
  }

  /** Moves a round body and slides it along anything it touches. */
  move(x: number, z: number, dx: number, dz: number, r: number, feet: number): { x: number; z: number } {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.5)));
    for (let i = 0; i < steps; i++) {
      x += dx / steps;
      z += dz / steps;
      for (const o of this.obstacles) {
        const ox = x - o.x, oz = z - o.z;
        const d = Math.hypot(ox, oz);
        if (d < o.r + r && d > 1e-6) {
          x = o.x + (ox / d) * (o.r + r);
          z = o.z + (oz / d) * (o.r + r);
        }
      }
      // Two passes settle inside corners.
      for (let pass = 0; pass < 2; pass++) {
        const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL);
        const r0 = Math.floor((z - r) / CELL), r1 = Math.floor((z + r) / CELL);
        for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) {
          if (!this.blocked(col, row, feet)) continue;
          const nx = Math.max(col * CELL, Math.min(x, (col + 1) * CELL));
          const nz = Math.max(row * CELL, Math.min(z, (row + 1) * CELL));
          const px = x - nx, pz = z - nz;
          const d = Math.hypot(px, pz);
          if (d >= r) continue;
          if (d > 1e-6) {
            x = nx + (px / d) * r;
            z = nz + (pz / d) * r;
          } else {
            // The centre itself is inside: leave by the nearest side.
            const out = [x - col * CELL, (col + 1) * CELL - x, z - row * CELL, (row + 1) * CELL - z];
            const side = out.indexOf(Math.min(...out));
            if (side === 0) x = col * CELL - r;
            else if (side === 1) x = (col + 1) * CELL + r;
            else if (side === 2) z = row * CELL - r;
            else z = (row + 1) * CELL + r;
          }
        }
      }
    }
    return { x, z };
  }

  /** First surface hit by a ray. The direction must be normalised. */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): RayHit | null {
    let col = Math.floor(ox / CELL), row = Math.floor(oz / CELL);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const stepX = dx === 0 ? Infinity : CELL / Math.abs(dx);
    const stepZ = dz === 0 ? Infinity : CELL / Math.abs(dz);
    let nextX = dx === 0 ? Infinity : ((col + (dx > 0 ? 1 : 0)) * CELL - ox) / dx;
    let nextZ = dz === 0 ? Infinity : ((row + (dz > 0 ? 1 : 0)) * CELL - oz) / dz;
    let t = 0, nx = 0, nz = 0;
    const hit = (at: number, hx: number, hy: number, hz: number): RayHit | null =>
      at > max ? null : { t: at, x: ox + dx * at, y: oy + dy * at, z: oz + dz * at, nx: hx, ny: hy, nz: hz };

    while (t <= max) {
      const cell = this.at(col, row);
      if (!cell) return null;
      const y = oy + dy * t;
      const shut = this.index(col, row) === this.closedDoor;
      const inSlab = cell.ceil !== null && y > cell.ceil && y < cell.top;
      if (y < cell.floor || inSlab || (shut && y < cell.top)) return hit(t, nx, 0, nz);
      const end = Math.min(nextX, nextZ);
      if (dy < 0) {
        const surface = cell.ceil !== null && y >= cell.top ? cell.top : cell.floor;
        const at = (surface - oy) / dy;
        if (at <= end) return hit(at, 0, 1, 0);
      } else if (dy > 0 && cell.ceil !== null && y <= cell.ceil) {
        const at = (cell.ceil - oy) / dy;
        if (at <= end) return hit(at, 0, -1, 0);
      }
      t = end;
      if (nextX < nextZ) { col += sx; nextX += stepX; nx = -sx; nz = 0; }
      else { row += sz; nextZ += stepZ; nx = 0; nz = -sz; }
    }
    return null;
  }

  canSee(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const d = Math.hypot(dx, dy, dz);
    return d < 1e-3 || this.raycast(ax, ay, az, dx / d, dy / d, dz / d, d - 0.05) === null;
  }

  /** Walking distance in cells from every cell to the target; -1 where there is no way. */
  distancesTo(x: number, z: number, avoid: ReadonlySet<number> = new Set()): Int16Array {
    const { cols, cells } = this.level;
    const dist = new Int16Array(cells.length).fill(-1);
    const start = this.cellIndexAt(x, z);
    if (!cells[start]) return dist;
    dist[start] = 0;
    const queue = [start];
    for (let head = 0; head < queue.length; head++) {
      const here = queue[head];
      const col = here % cols, row = Math.floor(here / cols);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = col + dc, r = row + dr;
        const next = this.index(c, r);
        // The walker moves from `next` to `here`, so that is the step to test.
        const from = this.at(c, r);
        if (!from || from.solid || next === this.closedDoor || dist[next] !== -1 || avoid.has(next)) continue;
        if (cells[here].floor - from.floor > 0.6) continue;
        dist[next] = dist[here] + 1;
        queue.push(next);
      }
    }
    return dist;
  }

  /** Centre of the neighbouring cell that is closer to the target of `dist`. */
  nextStep(x: number, z: number, dist: Int16Array): { x: number; z: number } | null {
    const col = Math.floor(x / CELL), row = Math.floor(z / CELL);
    let best = dist[this.index(col, row)];
    if (best === -1) best = 32767;
    let found: { x: number; z: number } | null = null;
    const feet = this.floorAt(x, z);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (this.blocked(col + dc, row + dr, feet)) continue;
      const d = dist[this.index(col + dc, row + dr)];
      if (d >= 0 && d < best) {
        best = d;
        found = { x: (col + dc + 0.5) * CELL, z: (row + dr + 0.5) * CELL };
      }
    }
    return found;
  }
}
