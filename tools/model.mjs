/**
 * Makes a downloaded 3D model (GLB) light enough for a phone and writes it as the JSON that src/render/models.ts reads.
 *
 *   npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
 *   node tools/model.mjs school-chair.glb src/render/models/chair.json 1100 90
 *
 * The numbers are how many triangles may be left, and by how many degrees to turn the model so that its front faces +z.
 * Two more can follow: how many times as large to make it, for files that are not in metres, and the width of its pictures (512).
 * The model ends up standing on y = 0 with its middle at x = z = 0, in metres.
 */
import { writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, flatten, join, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const [from, to, most = '1100', degrees = '0', scale = '1', side = '512'] = process.argv.slice(2), SIDE = Number(side);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(from);
await doc.transform(dequantize(), flatten(), join(), weld());

const nodes = doc.getRoot().listNodes().filter((n) => n.getMesh()), pieces = nodes.flatMap((n) => n.getMesh().listPrimitives().map((p) => ({ p, m: n.getWorldMatrix() })));
const turn = (Number(degrees) * Math.PI) / 180, c = Math.cos(turn), s = Math.sin(turn), all = pieces.reduce((n, { p }) => n + p.getIndices().getCount(), 0) / 3;
const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
const parts = pieces.map(({ p, m }) => {
  const [pos, nor, uv] = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map((k) => p.getAttribute(k)), n = pos.getCount(), at = new Float32Array(n * 3), way = new Float32Array(n * 3);
  const spin = ([x, y, z]) => [x * c + z * s, y, z * c - x * s];
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pos.getElement(i, []), [a, b, d] = nor.getElement(i, []);
    const q = spin([0, 1, 2].map((r) => m[r] * x + m[r + 4] * y + m[r + 8] * z + m[r + 12])).map((k) => k * Number(scale)), t = spin([0, 1, 2].map((r) => m[r] * a + m[r + 4] * b + m[r + 8] * d)), l = Math.hypot(...t) || 1;
    for (let k = 0; k < 3; k++) { at[i * 3 + k] = q[k]; way[i * 3 + k] = t[k] / l; low[k] = Math.min(low[k], q[k]); high[k] = Math.max(high[k], q[k]); }
  }
  const index = new Uint32Array(p.getIndices().getArray()), goal = Math.floor((index.length / 3) * Math.min(1, Number(most) / all)) * 3;
  let [less, error] = MeshoptSimplifier.simplify(index, at, 3, goal, 0.05);
  // Models made of many small pieces, such as knobs and handles, stay too heavy unless the smallest may go.
  if (less.length > goal * 1.3) [less, error] = MeshoptSimplifier.simplify(index, at, 3, goal, 0.1, ['Prune', 'Permissive']);
  return { at, way, uv: uv.getArray(), index: less, error, material: p.getMaterial() };
});

const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), middle = [(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2], reach = Math.max(...high.map((h, k) => Math.max(h - middle[k], middle[k] - low[k])));
// Forty years of dust and damp: brown patches of two sizes, always the same ones.
const dirt = await (async () => {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647, raw = (pixels) => sharp(pixels.data, { raw: { width: pixels.side, height: pixels.side, channels: 3 } });
  const patches = (side, most) => raw({ side, data: Buffer.from(Array.from({ length: side * side }, () => { const k = 1 - most * next() ** 1.6; return [255 * k, 255 * k * 0.94, 255 * k * 0.84]; }).flat()) }).resize(SIDE, SIDE, { kernel: 'cubic' }).png().toBuffer();
  return sharp(await patches(14, 0.42)).composite([{ input: await patches(90, 0.3), blend: 'multiply' }]).png().toBuffer();
})();
const out = { reach, size: high.map((h, k) => h - low[k]), parts: [] };
for (const { at, way, uv, index, error, material } of parts) {
  // Only the corners that are still in use.
  const used = new Map(), short = new Uint16Array(index.length);
  index.forEach((v, i) => { if (!used.has(v)) used.set(v, used.size); short[i] = used.get(v); });
  const p = new Int16Array(used.size * 3), n = new Int8Array(used.size * 3), t = new Float32Array(used.size * 2);
  for (const [v, i] of used) {
    for (let k = 0; k < 3; k++) { p[i * 3 + k] = Math.round(((at[v * 3 + k] - middle[k]) / reach) * 32767); n[i * 3 + k] = Math.round(way[v * 3 + k] * 127); }
    t[i * 2] = uv[v * 2]; t[i * 2 + 1] = uv[v * 2 + 1];
  }
  const picture = async (texture, quality, shade) => {
    if (!texture) return null;
    let image = sharp(Buffer.from(texture.getImage())).removeAlpha().resize(SIDE, SIDE, { fit: 'fill' });
    if (shade) image = sharp(await image.png().toBuffer()).composite([{ input: await sharp(Buffer.from(shade.getImage())).removeAlpha().resize(SIDE, SIDE, { fit: 'fill' }).extractChannel(0).toColourspace('srgb').png().toBuffer(), blend: 'multiply' }]);
    if (shade !== undefined) image = sharp(await image.png().toBuffer()).composite([{ input: dirt, blend: 'multiply' }]);
    return `data:image/jpeg;base64,${(await image.jpeg({ quality }).toBuffer()).toString('base64')}`;
  };
  // The game has no maps for shadows in corners, so they go into the colours.
  const map = await picture(material.getBaseColorTexture(), 80, material.getOcclusionTexture() ?? null), normal = await picture(material.getNormalTexture(), 82);
  out.parts.push({ corners: used.size, position: b64(p), normal: b64(n), uv: b64(t), index: b64(short), map, bumps: normal, color: material.getBaseColorFactor().slice(0, 3) });
  console.log(`${material.getName()}: ${index.length / 3} triangles, ${used.size} corners, error ${error.toFixed(4)}`);
}
writeFileSync(to, `${JSON.stringify(out)}\n`);
console.log(`${Math.round(all)} triangles before. Size ${out.size.map((v) => v.toFixed(2)).join(' x ')} m. ${Math.round(JSON.stringify(out).length / 1024)} KB.`);
