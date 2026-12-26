/**
 * Real 3D models of vehicles, furniture and boxes, from the free library of mint.gg. `tools/library.mjs` makes the files in public/models.
 * They are fetched before the game starts. Whatever does not arrive in time is drawn by code, as before.
 */
import * as THREE from 'three';
import { daylit } from './linings';

const NAMES = ['car', 'estate', 'bus', 'bus2', 'truck', 'engine', 'wagon', 'tanker', 'bumper', 'bench', 'bin', 'drum', 'roundabout', 'slide', 'bed', 'cot', 'gurney', 'trolley', 'piano', 'seats', 'shelf', 'mask', 'globe', 'wheelchair', 'projector', 'crate', 'suitcase', 'toolbox', 'schooldesk', 'schoolchair'] as const;
export type Name = typeof NAMES[number];

interface Shape { corners: number; position: string; normal: string; uv: string; index: string; far?: string }
interface Stored { reach: number; size: number[]; parts: (Shape & { lid?: Shape; map: string; bumps: string | null })[] }
export interface Piece {
  geometry: THREE.BufferGeometry;
  /** The same with fewer triangles, for a distance. */
  far: THREE.BufferGeometry;
  /** The part that opens, where there is one. */
  lid: THREE.BufferGeometry | null;
  material: THREE.MeshLambertMaterial;
}

const shelf = new Map<Name, Piece[]>();
const bytes = (text: string): ArrayBuffer => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;

async function picture(url: string, colours: boolean): Promise<THREE.Texture> {
  const t = await new THREE.TextureLoader().loadAsync(url);
  // As in the file format of the models: the first row of the picture is v = 0.
  t.flipY = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (colours) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function solid(p: Shape, reach: number, index = p.index): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(new Int16Array(bytes(p.position))).map((v) => (v / 32767) * reach), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(p.normal)), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bytes(p.uv)), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(index)), 1));
  return g;
}
async function fetched(name: Name): Promise<void> {
  const answer = await fetch(`${import.meta.env.BASE_URL}models/${name}.json`);
  if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
  const { reach, parts } = await answer.json() as Stored;
  shelf.set(name, await Promise.all(parts.map(async (p) => {
    const [map, normalMap] = await Promise.all([picture(p.map, true), p.bumps ? picture(p.bumps, false) : null]), geometry = solid(p, reach);
    const far = p.far ? new THREE.BufferGeometry().copy(geometry).setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(p.far)), 1)) : geometry;
    return { geometry, far, lid: p.lid ? solid(p.lid, reach) : null, material: new THREE.MeshLambertMaterial({ map, normalMap }) };
  })));
}
/** Fetches all of them, but does not hold up the game for longer than `patience` seconds. */
export async function fetchModels(patience: number): Promise<void> {
  await Promise.race([Promise.allSettled(NAMES.map(fetched)), new Promise((done) => { setTimeout(done, patience * 1000); })]);
}

/** The model, or null if it has not arrived. */
export const model = (name: Name): Piece[] | null => shelf.get(name) ?? null;

const painted = new Map<string, THREE.MeshLambertMaterial>();
/** The same material in another colour. Each one is only made once. */
export function tinted(material: THREE.MeshLambertMaterial, tint: number): THREE.MeshLambertMaterial {
  const key = `${material.uuid}/${tint}`;
  let m = painted.get(key);
  if (!m) { painted.set(key, (m = material.clone())); m.color.setHex(tint); }
  return m;
}
const indoors = new Map<THREE.Material, THREE.MeshLambertMaterial>();
/** The same material for rooms, where each thing has its own daylight. */
export function roomly(material: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
  let m = indoors.get(material);
  if (!m) indoors.set(material, (m = daylit(material.clone())));
  return m;
}

/** One of them, ready to be put somewhere. */
export function stand(name: Name, tint?: number): THREE.Group | null {
  const pieces = model(name);
  if (!pieces) return null;
  const g = new THREE.Group();
  for (const p of pieces) {
    const m = new THREE.Mesh(p.geometry, tint === undefined ? p.material : tinted(p.material, tint));
    m.castShadow = m.receiveShadow = true;
    m.userData.near = p.geometry; m.userData.far = p.far;
    g.add(m);
  }
  g.userData.real = true;
  return g;
}
const backs = new Map<THREE.Material, THREE.MeshLambertMaterial>();
/** The inside of its walls: the same picture, but dark. */
function hollow(material: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
  let m = backs.get(material);
  if (!m) { backs.set(material, (m = material.clone())); m.color.setRGB(0.22, 0.2, 0.18); m.normalMap = null; m.side = THREE.BackSide; }
  return m;
}
/** The inside of something that can be opened. Without it one would look through its walls. */
export function darken(g: THREE.Group, name: Name): void {
  for (const p of model(name) ?? []) { const m = new THREE.Mesh(p.geometry, hollow(p.material)); m.userData.inner = true; g.add(m); }
}
/** The part of it that opens, with its hinge at the origin. */
export function lidOf(name: Name, [x, y, z]: THREE.Vector3Tuple, tint?: number): THREE.Group {
  const g = new THREE.Group();
  for (const { lid, material } of model(name) ?? []) if (lid) {
    const shape = lid.clone().translate(-x, -y, -z);
    for (const m of [tint === undefined ? material : tinted(material, tint), hollow(material)]) { const o = new THREE.Mesh(shape, m); o.castShadow = o.receiveShadow = m.side === THREE.FrontSide; g.add(o); }
  }
  return g;
}
/** All triangles, or only the few for a distance. */
export function detail(o: THREE.Object3D, near: boolean): void {
  if (o instanceof THREE.Mesh) { if (o.userData.far) o.geometry = near ? o.userData.near : o.userData.far; if (o.userData.inner) o.visible = near; }
  for (const c of o.children) detail(c, near);
}
