/**
 * What forty winters did to the flat roofs of the town: some have fallen in, and young birches stand on most of them.
 * Only places and sizes live here. Nobody can walk on these roofs, so a hole changes nothing for path-finding. The one
 * roof that can be climbed, that of the hotel, gets birches along its edge and no holes.
 */
import { seeded } from '../random';
import type { Entity } from './city';
import type { House } from './houses';
import { distanceTo, inside, longest, rimTo, turning, type Prism, type Spot } from './shapes';

/** A hole in a roof, and the room that can be seen through it. */
export interface Break {
  at: Spot; r: number;
  /** The torn edge of the hole. */
  ring: Spot[];
  /** Four corners of the room below, and how far its floor lies under the roof. */
  room: Spot[]; depth: number;
}

/** Thickness of a roof. */
export const SLAB = 0.35;
/** Holes and birches are only made this far from the playable area. */
const NEAR = 70;
/** Share of the larger roofs that have fallen in: around the square, where the helicopter flies over them, and elsewhere. */
const BROKEN = 0.9, ELSEWHERE = 0.5, CENTRE = 340;

/** A torn edge around a place, with something left of the corners of the concrete slabs: `long` stretches it along the direction (dx, dz). */
export function ragged([x, z]: Spot, r: number, rnd: () => number, [dx, dz]: Spot = [1, 0], long = 1): Spot[] {
  const N = 11, first = rnd() * 6.28;
  return Array.from({ length: N }, (_, i): Spot => {
    const a = first + ((i + (rnd() - 0.5) * 0.6) / N) * Math.PI * 2, d = Math.min(r, (r * (0.5 + rnd() * 0.42)) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))), p = Math.cos(a) * d * long, q = Math.sin(a) * d;
    return [x + dx * p - dz * q, z + dz * p + dx * q];
  });
}

/** Tears holes into the roofs of `prisms`, and returns what grows up there. */
export function weather(prisms: Prism[], houses: House[], perimeter: Spot[]): Entity[] {
  const rnd = seeded(1986), out: Entity[] = [];
  const sprout = ([x, z]: Spot, y: number, small = false) => {
    const bush = rnd() < 0.22;
    out.push({ kind: bush ? 'bush' : 'birch', x, z, y, turn: rnd() * 6.28, size: bush ? 0.3 + rnd() * 0.25 : (small ? 0.2 : 0.28) + rnd() ** 1.6 * (small ? 0.14 : 0.3) });
  };
  const boxes = prisms.map(({ outline: o }) => { const xs = o.map((p) => p[0]), zs = o.map((p) => p[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; });
  const roofs = [
    ...prisms.flatMap((b, i) => (!b.unseen && !b.open && b.side !== 'metal' && b.side !== 'fence' && b.y1 - b.base > 3.5 && b.y1 - b.y0 > 0.6 ? [{ outline: b.outline, y: b.y1, b, i }] : [])),
    ...houses.flatMap((h) => h.slabs.filter((s) => s.roof).map(({ at: [u0, v0, u1, v1], y1 }) => ({ outline: [h.place(u0, v0), h.place(u1, v0), h.place(u1, v1), h.place(u0, v1)], y: y1, b: null, i: -1 }))),
  ];
  for (const { outline, y, b, i } of roofs) {
    const area = Math.abs(turning(outline)) / 2;
    if (area < 90) continue;
    const xs = outline.map((p) => p[0]), zs = outline.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    if (distanceTo(perimeter, (x0 + x1) / 2, (z0 + z1) / 2) > NEAR) continue;
    // Whatever else stands on this roof, or hides it.
    const above = prisms.filter((p, k) => k !== i && p.y1 > y + 0.05 && p.y0 < y + 5 && boxes[k][0] < x1 && boxes[k][2] > x0 && boxes[k][1] < z1 && boxes[k][3] > z0);
    const covers = houses.flatMap((h) => h.floors.filter((f) => f.y > y - 1).flatMap((f) => f.rooms.map((r) => ({ h, r }))));
    const free = (p: Spot, room: number) => inside(outline, ...p) && above.every((o) => distanceTo(o.outline, ...p) > room)
      && !covers.some(({ h, r: { at: [u0, v0, u1, v1] } }) => { const [u, v] = h.local(...p); return u > u0 - room && u < u1 + room && v > v0 - room && v < v1 + room; });
    const spot = (): Spot => [x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0)];

    const breaks: Break[] = [], depth = b?.floors ? 2.9 : 3.3;
    // Some roofs are a flat block on top of another one, which gets an opening too.
    const under = prisms.filter((p, k) => k !== i && !p.unseen && !p.open && p.y1 <= y && p.y1 > y - depth - 0.3 && boxes[k][0] < x1 && boxes[k][2] > x0 && boxes[k][1] < z1 && boxes[k][3] > z0);
    if (b && area > 180 && rnd() < (Math.hypot(x0 + x1, z0 + z1) / 2 < CENTRE ? BROKEN : ELSEWHERE)) {
      const [p, q] = longest(outline), l = Math.hypot(q[0] - p[0], q[1] - p[1]), d: Spot = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], want = Math.min(4, 1 + Math.floor(area / 650)), wider = area > 1200 && !b.floors ? 1.5 : 1;
      for (let k = 0; k < 90 && breaks.length < want; k++) {
        const at = spot(), r = (1.9 + rnd() * 2) * wider, long = 1 + rnd() * 0.5, wide = r + 0.5 + rnd(), far = r * long + 0.6 + rnd() * 1.4;
        if (!free(at, r * long + 1) || breaks.some((o) => Math.hypot(o.at[0] - at[0], o.at[1] - at[1]) < (o.r + r) * 1.5 + 3)) continue;
        const room = [[-far, -wide], [far, -wide], [far, wide], [-far, wide]].map(([s, t]): Spot => [at[0] + d[0] * s - d[1] * t, at[1] + d[1] * s + d[0] * t]);
        // The room has to fit between the walls, all along its sides.
        if (!room.every((c, n) => [0, 0.2, 0.4, 0.6, 0.8].every((t) => { const e = room[(n + 1) % 4], x = c[0] + (e[0] - c[0]) * t, z = c[1] + (e[1] - c[1]) * t; return inside(outline, x, z) && rimTo(outline, x, z) > 0.45; }))) continue;
        const opened = under.filter((p) => room.some((c) => distanceTo(p.outline, ...c) < 0.1));
        if (opened.some((p) => !room.every((c) => inside(p.outline, ...c)))) continue;
        // Nothing but air may be left where the room is.
        if (Math.min(b.y0, ...opened.map((p) => p.y0)) > y - depth - 0.3) continue;
        for (const p of opened) p.opened = [...p.opened ?? [], room];
        breaks.push({ at, r, ring: ragged(at, r, rnd, d, long), room, depth });
        // Now and then a birch has taken root on the floor below, and looks out.
        if (rnd() < 0.4) out.push({ kind: 'birch', x: at[0] + rnd() - 0.5, z: at[1] + rnd() - 0.5, y: y - depth, turn: rnd() * 6.28, size: 0.5 + rnd() * 0.15 });
      }
      if (breaks.length) b.breaks = breaks;
    }
    // Seeds stay where dirt gathers: behind the edge of the roof, and around the holes.
    const many = Math.min(12, Math.round(rnd() * (area / 170) + (breaks.length ? 4 : 0.8)));
    for (let k = 0, n = 0; k < 60 && n < many; k++) {
      const p = spot(), rim = rimTo(outline, ...p);
      if (rim < 0.6 || (rim > 2.6 && rnd() < 0.7) || !free(p, 0.7) || breaks.some((o) => Math.hypot(o.at[0] - p[0], o.at[1] - p[1]) < o.r * 1.5 + 0.2)) continue;
      sprout(p, y);
      n++;
    }
  }
  // The roof that can be climbed: small ones close to the edge, out of the way.
  for (const h of houses) h.plan.floors.forEach((f, n) => {
    const y = h.floors[n].y, taken: Spot[] = [...(f.furniture ?? []).map((o) => o.at), ...(h.plan.things ?? []).filter((t) => t.floor === n).map((t) => t.at)];
    for (const { at: [u0, v0, u1, v1] } of f.rooms.filter((r) => r.sky)) for (let k = 0, c = 0; k < 40 && c < 3; k++) {
      const p: Spot = [u0 + rnd() * (u1 - u0), v0 + rnd() * (v1 - v0)], open = f.rooms.every(({ at }) => at[0] === u0 && at[1] === v0 || p[0] < at[0] - 1 || p[0] > at[2] + 1 || p[1] < at[1] - 1 || p[1] > at[3] + 1);
      const edge = Math.min(p[0] - u0, u1 - p[0], p[1] - v0, v1 - p[1]);
      if (!open || edge < 0.4 || edge > 0.9 || taken.some((t) => Math.hypot(t[0] - p[0], t[1] - p[1]) < 2.4)) continue;
      taken.push(p);
      sprout(h.place(...p), y, true);
      c++;
    }
  });
  return out;
}
