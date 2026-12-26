/** Real 3D models, in one classroom, in the flats and in the houses that served the town, and at the radio stations. `tools/model.mjs` makes the files from what was downloaded. */
import * as THREE from 'three';
import type { House, RealKind } from '../level/houses';
import { daylit } from './linings';
import armchair from './models/armchair.json';
import ball from './models/ball.json';
import barberchair from './models/barber-chair.json';
import cardindex from './models/card-index.json';
import register from './models/cash-register.json';
import chair from './models/chair.json';
import daybed from './models/daybed.json';
import desk from './models/desk.json';
import duck from './models/duck.json';
import globelamp from './models/globe-lamp.json';
import kettle from './models/kettle.json';
import kitchenchair from './models/kitchen-chair.json';
import loungechair from './models/lounge-chair.json';
import nightstand from './models/nightstand.json';
import officedesk from './models/office-desk.json';
import openshelf from './models/open-shelf.json';
import parcel from './models/parcel.json';
import photoscreen from './models/photo-screen.json';
import sideboard from './models/sideboard.json';
import smallchair from './models/small-chair.json';
import smalltv from './models/small-tv.json';
import sofa from './models/sofa.json';
import stove from './models/stove.json';
import kitchentable from './models/table.json';
import radio from './models/radio.json';
import tv from './models/tv.json';
import wallunit from './models/wall-unit.json';

interface Stored { reach: number; parts: { corners: number; position: string; normal: string; uv: string; index: string; map: string | null; bumps: string | null; color: number[] }[] }
export interface Part { geometry: THREE.BufferGeometry; material: THREE.MeshLambertMaterial }
export type Real = Record<'desk' | 'chair' | RealKind, Part[]>;

/** The last classroom upstairs. All other classrooms have furniture made by code. */
const ROOM = { house: 'School No. 3', floor: 1, until: 16 };
export const isReal = (house: string, floor: number, u: number): boolean => house === ROOM.house && floor === ROOM.floor && u < ROOM.until;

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
const unpack = ({ reach, parts }: Stored, indoors = true): Part[] => parts.map((p) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(new Int16Array(bytes(p.position))).map((v) => (v / 32767) * reach), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(p.normal)), 3, true));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bytes(p.uv)), 2));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(p.index)), 1));
  const [r, g, b] = p.color;
  const material = new THREE.MeshLambertMaterial({ map: picture(p.map, true), normalMap: picture(p.bumps, false), color: new THREE.Color(r, g, b) });
  return { geometry, material: indoors ? daylit(material) : material };
});

const FLAT: Record<RealKind, Stored> = {
  tv, daybed, armchair, kitchentable, kitchenchair, stove, barberchair, officedesk, wallunit, sideboard, sofa, loungechair, photoscreen, smalltv, register, cardindex, parcel, nightstand,
  smallchair, openshelf, globelamp, kettle, ball, duck,
};
/** Only what these buildings need, because every picture takes memory. */
export function realModels(houses: House[]): Real {
  const used = new Set(houses.flatMap((h) => h.plan.floors.flatMap((f) => (f.furniture ?? []).map((o) => o.kind as string)))), school = houses.some((h) => h.plan.name === ROOM.house);
  const flat = Object.fromEntries(Object.entries(FLAT).map(([kind, file]) => [kind, used.has(kind) ? unpack(file) : []])) as Record<RealKind, Part[]>;
  // Its varnish has gone dull.
  for (const { material } of flat.kitchentable) material.color.setRGB(0.6, 0.78, 0.85);
  return { ...flat, desk: school ? unpack(desk) : [], chair: school ? unpack(chair) : [] };
}

const LOOSE = { radio };
/** Things that stand in the open, each drawn by itself. */
export const loose = (kind: keyof typeof LOOSE): Part[] => unpack(LOOSE[kind], false);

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
