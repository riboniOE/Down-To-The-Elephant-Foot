/**
 * Fetches the centre of Pripyat from OpenStreetMap and writes src/level/pripyat-map.json.
 * Run with: npm run import-map            (downloads)
 *       or: npm run import-map -- file    (reads a saved API answer)
 *
 * Map data © OpenStreetMap contributors, available under the Open Database License.
 */
import { readFile, writeFile } from 'node:fs/promises';

/** Origin of the game world: the central square. x runs east and z runs south, in metres. */
const LAT = 51.4066, LON = 30.057, REACH = 640;
const URL_ = 'https://api.openstreetmap.org/api/0.6/map.json?bbox=30.046,51.400,30.068,51.413';

const saved = process.argv[2];
let raw;
if (saved) raw = JSON.parse(await readFile(saved, 'utf8'));
else {
  const answer = await fetch(URL_, { signal: AbortSignal.timeout(60_000) });
  if (!answer.ok) throw new Error(`OpenStreetMap answered ${answer.status}`);
  raw = await answer.json();
}

const nodes = new Map(), ways = new Map(), relations = [];
for (const e of raw.elements) {
  if (e.type === 'node') nodes.set(e.id, e);
  else if (e.type === 'way') ways.set(e.id, e);
  else relations.push(e);
}
const east = Math.cos((LAT * Math.PI) / 180) * 111_320;
const round = (n) => Math.round(n * 10) / 10;
const point = (id) => {
  const n = nodes.get(id);
  return n && [round((n.lon - LON) * east), round((LAT - n.lat) * 111_320)];
};
const line = (refs) => refs.map(point).filter(Boolean);
const near = (p) => p.some(([x, z]) => Math.hypot(x, z) < REACH);
const closed = (refs) => refs.length > 3 && refs[0] === refs.at(-1);

/** Joins the open pieces of a multipolygon into rings. */
function rings(pieces) {
  const open = pieces.map((p) => [...p]);
  const out = [];
  while (open.length) {
    let ring = open.shift();
    while (!closed(ring)) {
      const end = ring.at(-1);
      const i = open.findIndex((p) => p[0] === end || p.at(-1) === end);
      if (i < 0) break;
      const [next] = open.splice(i, 1);
      ring = ring.concat((next[0] === end ? next : next.reverse()).slice(1));
    }
    if (closed(ring)) out.push(ring);
  }
  return out;
}

const map = { source: '© OpenStreetMap contributors, ODbL 1.0', buildings: [], roads: [], paving: [] };
function building(id, tags, refs) {
  const p = line(refs.slice(0, -1));
  if (p.length < 3 || !near(p)) return;
  const b = { id, levels: Number.parseFloat(tags['building:levels']) || 1, kind: tags.building ?? 'yes', p };
  const name = tags['name:en'] ?? tags.name;
  if (name) b.name = name;
  map.buildings.push(b);
}

const partOfRelation = new Set();
for (const r of relations) {
  if (!r.tags?.building) continue;
  const outer = r.members.filter((m) => m.type === 'way' && m.role === 'outer' && ways.has(m.ref));
  for (const ring of rings(outer.map((m) => ways.get(m.ref).nodes))) building(r.id, r.tags, ring);
  for (const m of outer) partOfRelation.add(m.ref);
}
const WIDTH = { tertiary: 9, residential: 7, unclassified: 8, living_street: 5, service: 4, track: 4, pedestrian: 4, footway: 2.4, path: 1.6, steps: 3 };
for (const w of ways.values()) {
  const t = w.tags ?? {};
  if (t.building && closed(w.nodes) && !partOfRelation.has(w.id)) building(w.id, t, w.nodes);
  else if (t.highway && WIDTH[t.highway]) {
    const p = line(w.nodes);
    if (!near(p)) continue;
    if (t.area === 'yes' && closed(w.nodes)) map.paving.push(p.slice(0, -1));
    else map.roads.push({ kind: t.highway, width: WIDTH[t.highway], p });
  }
}
map.buildings.sort((a, b) => a.id - b.id);

const rows = (list) => `[\n${list.map((x) => JSON.stringify(x)).join(',\n')}\n]`;
await writeFile(
  new URL('../src/level/pripyat-map.json', import.meta.url),
  `{"source":${JSON.stringify(map.source)},\n"buildings":${rows(map.buildings)},\n"roads":${rows(map.roads)},\n"paving":${rows(map.paving)}}\n`,
);
console.log(`${map.buildings.length} buildings, ${map.roads.length} streets and paths, ${map.paving.length} paved areas`);
