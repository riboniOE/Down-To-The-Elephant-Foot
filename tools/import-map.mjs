/**
 * Fetches the centre of Pripyat from OpenStreetMap and writes src/level/pripyat-map.json.
 * Run with: npm run import-map            (downloads)
 *       or: npm run import-map -- file    (reads a saved API answer)
 *
 * Map data © OpenStreetMap contributors, available under the Open Database License.
 * Land heights: Terrain Tiles on AWS (Mapzen), from SRTM data courtesy of the U.S. Geological Survey.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';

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

const map = { source: '© OpenStreetMap contributors, ODbL 1.0', buildings: [], roads: [], paving: [], details: [] };
function building(id, tags, refs) {
  const p = line(refs.slice(0, -1));
  if (p.length < 3 || !near(p)) return;
  const b = { id, levels: Number.parseFloat(tags['building:levels']) || 1, kind: tags.building ?? 'yes', p };
  const name = tags['name:en'] ?? tags.name;
  if (name) b.name = name;
  if (tags.shop === 'kiosk' || tags.shop === 'ticket') b.kind = 'kiosk';
  if (tags['shelter_type'] === 'public_transport') b.kind = 'busstop';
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

/** Small things that make a street: which tag means what in the game. Names and notes are left out on purpose. */
function detail(t) {
  if (t['building:part'] && Number(t['building:levels']) > 1) return 'part';
  if (t.natural === 'water') return 'basin';
  if (t.leisure === 'park' && !t.name) return 'bed';
  if (t.barrier === 'ditch') return 'ditch';
  if (t.barrier === 'wall') return 'wall';
  if (t.barrier === 'fence') return 'railing';
  if (t.natural === 'tree_row') return 'treerow';
  if (t.highway === 'steps') return 'steps';
  if (t.highway === 'crossing') return 'crossing';
  if (t.highway === 'traffic_signals') return 'signal';
  if (t.historic === 'memorial') return 'stand';
  if (t.advertising === 'billboard' && !t.level) return 'billboard';
  if (t.amenity === 'telephone') return 'phone';
  if (t.amenity === 'bench') return 'bench';
  if (t.amenity === 'waste_basket') return 'bin';
  if (t.amenity === 'letter_box') return 'letterbox';
  return null;
}
for (const e of raw.elements) {
  if (e.type === 'relation' || !e.tags) continue;
  const kind = detail(e.tags);
  const p = e.type === 'node' ? [point(e.id)] : line(e.nodes);
  if (!kind || !near(p)) continue;
  const d = { kind, p };
  if (kind === 'part') d.levels = Number(e.tags['building:levels']);
  if (e.type === 'way' && closed(e.nodes)) p.pop();
  map.details.push(d);
}

/** Reads the colours of an 8-bit PNG without interlacing, which is what the height tiles are. */
function pixels(png) {
  let at = 8, width = 0, channels = 3;
  const data = [];
  while (at < png.length) {
    const size = png.readUInt32BE(at), type = png.toString('latin1', at + 4, at + 8), body = png.subarray(at + 8, at + 8 + size);
    if (type === 'IHDR') { width = body.readUInt32BE(0); channels = body[9] === 6 ? 4 : 3; }
    if (type === 'IDAT') data.push(body);
    at += 12 + size;
  }
  const raw_ = inflateSync(Buffer.concat(data)), row = width * channels, rows = raw_.length / (row + 1);
  const out = Buffer.alloc(row * rows);
  for (let y = 0; y < rows; y++) for (let i = 0; i < row; i++) {
    const a = i >= channels ? out[y * row + i - channels] : 0, b = y ? out[(y - 1) * row + i] : 0;
    const c = y && i >= channels ? out[(y - 1) * row + i - channels] : 0;
    const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
    const guess = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][raw_[y * (row + 1)]];
    out[y * row + i] = raw_[y * (row + 1) + 1 + i] + guess;
  }
  return { width, channels, out };
}

/**
 * Heights of the land on a grid, in metres above the square. The measurements also
 * see roofs and treetops, so they are smoothed until only the land is left.
 */
async function heights() {
  const ZOOM = 14, SIZE = 256, STEP = 40, SMOOTH = 60;
  const n = 2 ** ZOOM, rad = (LAT * Math.PI) / 180;
  const cx = ((LON + 180) / 360) * n * SIZE, cy = ((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n * SIZE;
  const metres = (Math.cos(rad) * 40_075_017) / n / SIZE;
  const tiles = new Map();
  const tile = async (x, y) => {
    const key = `${x}/${y}`;
    if (!tiles.has(key)) {
      const answer = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${ZOOM}/${key}.png`, { signal: AbortSignal.timeout(60_000) });
      if (!answer.ok) throw new Error(`The height tiles answered ${answer.status}`);
      tiles.set(key, pixels(Buffer.from(await answer.arrayBuffer())));
    }
    return tiles.get(key);
  };
  const measured = async (px, py) => {
    const t = await tile(Math.floor(px / SIZE), Math.floor(py / SIZE));
    const i = ((py % SIZE) * t.width + (px % SIZE)) * t.channels;
    return t.out[i] * 256 + t.out[i + 1] + t.out[i + 2] / 256 - 32768;
  };
  const land = async (x, z) => {
    const r = Math.ceil((SMOOTH * 2.3) / metres);
    let sum = 0, weight = 0;
    for (let j = -r; j <= r; j += 2) for (let i = -r; i <= r; i += 2) {
      const w = Math.exp(-((i * i + j * j) * metres * metres) / (2 * SMOOTH * SMOOTH));
      sum += w * await measured(Math.round(cx + x / metres + i), Math.round(cy + z / metres + j));
      weight += w;
    }
    return sum / weight;
  };
  const side = (REACH * 2) / STEP + 1, zero = await land(0, 0), v = [];
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    v.push(Math.round((await land(i * STEP - REACH, j * STEP - REACH) - zero) * 100) / 100);
  }
  return { from: -REACH, step: STEP, side, v };
}
map.heights = await heights();

const rows = (list) => `[\n${list.map((x) => JSON.stringify(x)).join(',\n')}\n]`;
await writeFile(
  new URL('../src/level/pripyat-map.json', import.meta.url),
  `{"source":${JSON.stringify(map.source)},\n"buildings":${rows(map.buildings)},\n"roads":${rows(map.roads)},\n"paving":${rows(map.paving)},\n"details":${rows(map.details)},\n"heights":${JSON.stringify(map.heights)}}\n`,
);
console.log(`${map.buildings.length} buildings, ${map.roads.length} streets and paths, ${map.paving.length} paved areas, ${map.details.length} details`);
