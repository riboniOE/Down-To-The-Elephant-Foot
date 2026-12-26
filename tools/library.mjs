/**
 * Fetches 3D models from the free library of mint.gg (CC0) and makes them light enough for a phone.
 * `tools/library.json` lists which ones, and src/render/library.ts puts them into the game.
 *
 *   npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
 *   node tools/library.mjs [folder for the downloads] [name of one model, to make only that one]
 *
 * For each model the list says:
 *   from      its name in the library
 *   size      width, height and depth in metres. With 0 for two of them, they follow from the third
 *   turn      by how many degrees to turn it, so that its front faces +z
 *   lay       true to put it on its back
 *   triangles how many may be left, and `far` how many of those from a distance
 *   side      width of its picture
 *   fade      how much colour the years have left, 0 to 1, and `light` how bright it still is
 *   dirt      how dirty it is, 0 to 1, and `rust` how rusty
 *   lid       the part that opens: a box [x0, y0, z0, x1, y1, z1] in metres. It is cut out and kept apart
 *   back      true if only what faces +z belongs to that part
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, flatten, join, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const [store = '/tmp/mint', only] = process.argv.slice(2), LIST = JSON.parse(readFileSync(new URL('library.json', import.meta.url), 'utf8')), OUT = new URL('../public/models/', import.meta.url);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
mkdirSync(store, { recursive: true });
mkdirSync(OUT, { recursive: true });

const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const clamp = (v) => Math.max(0, Math.min(255, v));

/** Patches of four sizes, always the same ones: 0 to 1 for each dot. */
async function patches(side, seed, fine) {
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const layer = (n) => sharp(Buffer.from(Array.from({ length: n * n }, () => next() * 255)), { raw: { width: n, height: n, channels: 1 } }).resize(side, side, { kernel: 'cubic' }).toColourspace('b-w').raw().toBuffer();
  const [a, b, c, d] = await Promise.all([layer(fine), layer(fine * 3), layer(fine * 8), layer(side / 2)]), out = new Float32Array(side * side);
  for (let i = 0; i < out.length; i++) out[i] = (a[i] * 0.36 + b[i] * 0.28 + c[i] * 0.22 + d[i] * 0.14) / 255;
  return out;
}

async function make({ name, from, size, turn = 0, lay = false, triangles = 2000, far = Math.round(triangles / 6), side = 512, fade = 1, light = 1, dirt = 0.4, rust = 0, lid, back = false }) {
  const file = `${store}/${from}.glb`;
  if (!existsSync(file)) {
    const answer = await fetch(`https://mint.gg/free-3d-models/download/${from}`);
    if (!answer.ok) throw new Error(`${from}: ${answer.status}`);
    writeFileSync(file, Buffer.from(await answer.arrayBuffer()));
  }
  const doc = await io.read(file);
  await doc.transform(dequantize(), flatten(), join(), weld());

  // Turned, and then fitted into the size it has in the game.
  const a = (turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), way = ([x, y, z]) => { const p = [x * c + z * s, y, z * c - x * s]; return lay ? [p[0], p[2], -p[1]] : p; };
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  const pieces = doc.getRoot().listNodes().filter((n) => n.getMesh()).flatMap((n) => n.getMesh().listPrimitives().map((p) => {
    const m = n.getWorldMatrix(), [pos, nor, tex] = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map((k) => p.getAttribute(k)), at = [], normal = [], uv = [];
    for (let i = 0; i < pos.getCount(); i++) {
      const [x, y, z] = pos.getElement(i, []), [nx, ny, nz] = nor.getElement(i, []), q = way([0, 1, 2].map((r) => m[r] * x + m[r + 4] * y + m[r + 8] * z + m[r + 12]));
      q.forEach((v, k) => { low[k] = Math.min(low[k], v); high[k] = Math.max(high[k], v); });
      at.push(q); normal.push(way([0, 1, 2].map((r) => m[r] * nx + m[r + 4] * ny + m[r + 8] * nz))); uv.push(tex ? tex.getElement(i, []) : [0, 0]);
    }
    return { at, normal, uv, index: [...p.getIndices().getArray()], material: p.getMaterial() };
  }));
  const raw = high.map((h, k) => h - low[k]), known = size.findIndex((v) => v > 0), scale = raw.map((r, k) => (size[k] || (size[known] / raw[known]) * r) / r), all = pieces.reduce((n, p) => n + p.index.length / 3, 0);
  for (const p of pieces) {
    p.at = p.at.map((q) => q.map((v, k) => (v - (k === 1 ? low[1] : (low[k] + high[k]) / 2)) * scale[k]));
    p.normal = p.normal.map((q) => { const t = q.map((v, k) => v / scale[k]), l = Math.hypot(...t) || 1; return t.map((v) => v / l); });
  }
  const reach = Math.max(...raw.map((r, k) => (r * scale[k]) / (k === 1 ? 1 : 2)));

  const simpler = (p, index, most) => {
    const flat = new Float32Array(p.at.flat()), goal = Math.floor(Math.max(8, (most * p.index.length) / 3 / all)) * 3, list = new Uint32Array(index);
    if (list.length <= goal) return [...list];
    // The places on the picture count too, or it would be smeared over the larger triangles.
    const looks = new Float32Array(p.at.flatMap((_, i) => [...p.uv[i], ...p.normal[i]]));
    let [less] = MeshoptSimplifier.simplifyWithAttributes(list, flat, 3, looks, 5, [2, 2, 0.25, 0.25, 0.25], null, goal, 0.08);
    // Models made of many small pieces stay too heavy unless the smallest may go.
    if (less.length > goal * 1.25) [less] = MeshoptSimplifier.simplify(list, flat, 3, goal, 0.2, ['Prune', 'Permissive']);
    return [...less];
  };
  /** Cuts the triangles along the sides of the box. What lies in it goes one way, the rest the other. */
  const cut = (p, index, box) => {
    let inside = index;
    const rest = [];
    const mix = (i, j, k) => { for (const list of [p.at, p.normal, p.uv]) list.push(list[i].map((v, n) => v + (list[j][n] - v) * k)); return p.at.length - 1; };
    for (let axis = 0; axis < 3; axis++) for (const [limit, sign] of [[box[axis], 1], [box[axis + 3], -1]]) {
      const next = [];
      for (let i = 0; i < inside.length; i += 3) {
        const t = inside.slice(i, i + 3), d = t.map((v) => (p.at[v][axis] - limit) * sign);
        if (d.every((v) => v >= 0)) { next.push(...t); continue; }
        if (d.every((v) => v <= 0)) { rest.push(...t); continue; }
        const good = [], bad = [];
        for (let k = 0; k < 3; k++) {
          const n = (k + 1) % 3;
          (d[k] >= 0 ? good : bad).push(t[k]);
          if (d[k] >= 0 !== d[n] >= 0) { const v = mix(t[k], t[n], d[k] / (d[k] - d[n])); good.push(v); bad.push(v); }
        }
        for (const [list, to] of [[good, next], [bad, rest]]) for (let k = 2; k < list.length; k++) to.push(list[0], list[k - 1], list[k]);
      }
      inside = next;
    }
    if (back) {
      const leaf = [];
      for (let i = 0; i < inside.length; i += 3) {
        const t = inside.slice(i, i + 3), [a, b, c] = t.map((v) => p.at[v]), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        (n[2] > 0.35 * Math.hypot(...n) ? leaf : rest).push(...t);
      }
      inside = leaf;
    }
    return [inside, rest];
  };
  const pack = (p, index, distant) => {
    const used = new Map(), short = (list) => Uint16Array.from(list, (v) => { if (!used.has(v)) used.set(v, used.size); return used.get(v); }), near = short(index), low = distant && short(distant);
    const position = new Int16Array(used.size * 3), normal = new Int8Array(used.size * 3), uv = new Float32Array(used.size * 2);
    for (const [v, i] of used) {
      for (let k = 0; k < 3; k++) { position[i * 3 + k] = Math.round((p.at[v][k] / reach) * 32767); normal[i * 3 + k] = Math.round(p.normal[v][k] * 127); }
      uv.set(p.uv[v], i * 2);
    }
    if (used.size > 65535) throw new Error(`${name}: too many corners`);
    return { corners: used.size, position: b64(position), normal: b64(normal), uv: b64(uv), index: b64(near), ...low ? { far: b64(low) } : {} };
  };

  const stains = await patches(side, 7, 9), spots = await patches(side, 77, 13);
  /** Forty years outside: paler, with brown dirt, and rust where the paint has gone. The game has no maps for shadows in corners, so they go into the colours. */
  const picture = async (material) => {
    const texture = material.getBaseColorTexture(), factor = material.getBaseColorFactor(), read = (t) => sharp(Buffer.from(t.getImage())).removeAlpha().resize(side, side, { fit: 'fill' }).toColourspace('srgb').raw().toBuffer();
    const colour = texture ? await read(texture) : Buffer.alloc(side * side * 3, 255), corner = material.getOcclusionTexture() && await read(material.getOcclusionTexture());
    for (let i = 0; i < side * side; i++) {
      const d = 1 - dirt * Math.max(0, stains[i] * 2.2 - 0.65), ao = corner ? corner[i * 3] / 255 : 1, r = rust * Math.max(0, Math.min(1, (spots[i] - 0.63 + rust * 0.13) * 9));
      const rgb = [0, 1, 2].map((k) => colour[i * 3 + k] * (texture ? 1 : factor[k])), grey = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11;
      for (let k = 0; k < 3; k++) {
        const v = (grey + (rgb[k] - grey) * fade) * light * d * [1, 0.95, 0.86][k] ** (1 - d + 0.2);
        colour[i * 3 + k] = clamp((v + ([104, 58, 32][k] * (0.55 + stains[i] * 0.8) - v) * r) * ao);
      }
    }
    return `data:image/webp;base64,${(await sharp(colour, { raw: { width: side, height: side, channels: 3 } }).webp({ quality: 78 }).toBuffer()).toString('base64')}`;
  };
  const bumps = async (t) => (t ? `data:image/webp;base64,${(await sharp(Buffer.from(t.getImage())).removeAlpha().resize(side, side, { fit: 'fill' }).webp({ quality: 74 }).toBuffer()).toString('base64')}` : null);

  const out = { reach, size: raw.map((r, k) => +(r * scale[k]).toFixed(3)), parts: [] };
  let count = 0;
  for (const p of pieces) {
    const index = simpler(p, p.index, triangles);
    count += index.length / 3;
    const [leaf, body] = lid ? cut(p, index, lid) : [null, index];
    out.parts.push({ ...pack(p, body, lid ? null : simpler(p, index, far)), ...leaf?.length ? { lid: pack(p, leaf) } : {}, map: await picture(p.material), bumps: await bumps(p.material.getNormalTexture()) });
  }
  const text = `${JSON.stringify(out)}\n`;
  writeFileSync(new URL(`${name}.json`, OUT), text);
  console.log(`${name}: ${Math.round(all)} triangles before, ${count} now. ${out.size.join(' x ')} m. ${Math.round(text.length / 1024)} KB.`);
}

const jobs = LIST.filter((m) => !only || m.name === only);
await Promise.all([0, 1, 2, 3].map(async () => { for (let m = jobs.shift(); m; m = jobs.shift()) await make(m); }));
