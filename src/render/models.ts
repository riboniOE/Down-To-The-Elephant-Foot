/** Real 3D models, on trial in one classroom of the test version. `tools/model.mjs` makes the files from what was downloaded. */
import * as THREE from 'three';
import { daylit } from './linings';
import chair from './models/chair.json';
import desk from './models/desk.json';

interface Stored { reach: number; parts: { corners: number; position: string; normal: string; uv: string; index: string; map: string | null; bumps: string | null; color: number[] }[] }
export interface Part { geometry: THREE.BufferGeometry; material: THREE.MeshLambertMaterial }
export interface Classroom { desk: Part[]; chair: Part[] }

/** The last classroom upstairs. The one next to it keeps the furniture made by code, so that the two can be compared. */
const ROOM = { house: 'School No. 3', floor: 1, until: 16 };
export const isTrial = (house: string, floor: number, u: number): boolean => house === ROOM.house && floor === ROOM.floor && u < ROOM.until;

const bytes = (text: string): ArrayBuffer => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
function picture(url: string | null, colours: boolean): THREE.Texture | null {
  if (!url) return null;
  const t = new THREE.TextureLoader().load(url);
  // As in the file format of the models: the first row of the picture is v = 0.
  t.flipY = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (colours) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const unpack = ({ reach, parts }: Stored): Part[] => parts.map((p) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(new Int16Array(bytes(p.position))).map((v) => (v / 32767) * reach), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(p.normal)), 3, true));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bytes(p.uv)), 2));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(p.index)), 1));
  const [r, g, b] = p.color;
  return { geometry, material: daylit(new THREE.MeshLambertMaterial({ map: picture(p.map, true), normalMap: picture(p.bumps, false), color: new THREE.Color(r, g, b) })) };
});

/** The models, or nothing in the published game, whose files do not contain them. */
export const classroom = (): Classroom | null => (import.meta.env.MODE === 'production' ? null : { desk: unpack(desk), chair: unpack(chair) });

/** Many of the same thing, drawn at once. Each has its own daylight. */
export function many(parts: Part[], places: { at: THREE.Matrix4; lit: number }[]): THREE.InstancedMesh[] {
  const lit = new THREE.InstancedBufferAttribute(new Float32Array(places.map((p) => p.lit)), 1);
  return parts.map(({ geometry, material }) => {
    const mesh = new THREE.InstancedMesh(geometry.clone().setAttribute('lit', lit), material, places.length);
    // No two have aged alike.
    places.forEach((p, i) => { mesh.setMatrixAt(i, p.at); mesh.setColorAt(i, new THREE.Color().setScalar(0.85 + ((i * 0.618) % 1) * 0.35)); });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    return mesh;
  });
}
