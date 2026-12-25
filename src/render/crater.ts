/** Where the suit came down on the road: scorched earth in the hole, cracks around it, and the broken asphalt that it threw up. */
import * as THREE from 'three';
import type { Level } from '../level/city';
import { CRATER } from '../level/ground';
import { seeded } from '../random';
import { freeze, v } from './scenery';
import { canvas, grime, speck } from './textures';

/** How far the cracks reach, in metres, and how many dots the picture has across. */
const WIDE = 6.2, DOTS = 256;

/** The hole seen from above. Beyond the cracks it is clear, and the road shows. */
const picture = () => canvas(DOTS, DOTS, (g, rnd) => {
  const half = DOTS / 2, metre = half / WIDE;
  g.translate(half, half);
  const torn = (r: number, rough: number, seed: number) => {
    g.beginPath();
    for (let a = 0; a < 6.28; a += 0.04) {
      const d = metre * (r + rough * (Math.sin(a * 3 + seed) + 0.7 * Math.sin(a * 7 + seed * 2) + 0.5 * Math.sin(a * 13 + seed * 5) + 0.35 * Math.sin(a * 29 + seed)));
      g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    g.closePath();
    g.fill();
  };
  // Dust lies over the road, thinner farther out.
  const dust = g.createRadialGradient(0, 0, metre * 2.4, 0, 0, metre * 5.4);
  dust.addColorStop(0, 'rgba(74,64,50,.75)'); dust.addColorStop(1, 'rgba(74,64,50,0)');
  g.fillStyle = dust;
  g.fillRect(-half, -half, DOTS, DOTS);
  // Cracks run outwards, and some of them fork.
  g.strokeStyle = 'rgba(12,11,10,.92)';
  g.lineCap = 'round';
  const split = (x: number, y: number, a: number, long: number, thick: number) => {
    for (let gone = 0; gone < long; gone += 0.16) {
      a += (rnd() - 0.5) * 0.7;
      const nx = x + Math.cos(a) * 0.16, ny = y + Math.sin(a) * 0.16;
      g.lineWidth = metre * thick * (1 - (gone / long) * 0.8);
      g.beginPath(); g.moveTo(x * metre, y * metre); g.lineTo(nx * metre, ny * metre); g.stroke();
      x = nx; y = ny;
      if (thick > 0.05 && rnd() < 0.1) split(x, y, a + (rnd() < 0.5 ? -0.8 : 0.8), (long - gone) * 0.6, thick * 0.6);
    }
  };
  for (let i = 0; i < 17; i++) { const a = ((i + rnd() * 0.7) / 17) * 6.28; split(Math.cos(a) * 2.5, Math.sin(a) * 2.5, a, 1.3 + rnd() * 1.7, 0.06 + rnd() * 0.05); }
  // The thickness of the asphalt, the gravel under it, and the earth under that.
  g.fillStyle = 'rgb(20,19,18)'; torn(2.75, 0.09, 1);
  g.fillStyle = 'rgb(82,75,64)'; torn(2.6, 0.09, 1.1);
  g.fillStyle = 'rgb(56,45,33)'; torn(2.2, 0.1, 4);
  for (let i = 0; i < 3800; i++) {
    const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 2.55 * metre, n = 28 + rnd() * 78, size = 0.25 + rnd() ** 4 * 2.6;
    g.fillStyle = `rgba(${n},${n * 0.88},${n * 0.72},.75)`;
    speck(g, Math.cos(a) * d, Math.sin(a) * d, size, size * (0.6 + rnd() * 0.4));
  }
  const burnt = g.createRadialGradient(0, 0, 0, 0, 0, metre * 2);
  burnt.addColorStop(0, 'rgba(10,9,8,.8)'); burnt.addColorStop(0.45, 'rgba(12,10,8,.5)'); burnt.addColorStop(1, 'rgba(12,10,8,0)');
  g.fillStyle = burnt;
  g.fillRect(-half, -half, DOTS, DOTS);
}, 77);

/** A flat broken piece with a rough outline. */
function shard(rnd: () => number, wide: number, thick: number): THREE.BufferGeometry {
  const sides = 5 + Math.floor(rnd() * 3), shape = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const a = ((i + rnd() * 0.6) / sides) * 6.28, r = (wide / 2) * (0.75 + rnd() * 0.4);
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2).rotateX(-Math.PI / 2);
}

/** Painted once and kept, however often the chapter begins again. */
let paints: ReturnType<typeof mix> | null = null;
function mix() {
  const earth = new THREE.MeshLambertMaterial({ map: picture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // Close by, the picture alone is too smooth: fine grit lies over it.
  const grit = { value: canvas(128, 128, (g, r) => { grime(g, r, [128, 128, 128], 120, 40, 0.3); for (let i = 0; i < 500; i++) { const n = r() < 0.5 ? 60 : 190; g.fillStyle = `rgba(${n},${n},${n},.6)`; const size = 0.5 + r() * r() * 3; speck(g, r() * 128, r() * 128, size, size * 0.8); } }, 79) };
  earth.onBeforeCompile = (shader) => {
    shader.uniforms.grit = grit;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D grit;')
      .replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb *= 0.35 + 3.0 * texture2D(grit, vMapUv * ${(WIDE * 2 / 1.7).toFixed(2)}).r;`);
  };
  const tar = new THREE.MeshLambertMaterial({ map: canvas(64, 64, (g, r) => grime(g, r, [58, 59, 60], 34, 14, 0.1), 78) });
  return { earth, tar };
}

export function buildCrater({ ground, source }: Level): THREE.Group {
  const [x0, z0] = source.start.at, rnd = seeded(58), root = new THREE.Group();

  // It follows the ground closely, so that it lies on it like paint.
  const RINGS = 40, ROUND = 96, at: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= RINGS; i++) for (let k = 0; k <= ROUND; k++) {
    const r = (i / RINGS) * WIDE, a = (k / ROUND) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    at.push(x0 + x, ground.at(x0 + x, z0 + z) + 0.025, z0 + z);
    uv.push(0.5 + x / WIDE / 2, 0.5 - z / WIDE / 2);
    if (i < RINGS && k < ROUND) { const p = i * (ROUND + 1) + k, q = p + ROUND + 1; index.push(p, p + 1, q, p + 1, q + 1, q); }
  }
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  sheet.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  sheet.setIndex(index);
  sheet.computeVertexNormals();
  const { earth, tar } = (paints ??= mix());
  const floor = new THREE.Mesh(sheet, earth);
  floor.receiveShadow = true;
  root.add(floor);

  const pieces = new THREE.Group();
  /** `lift` is how far the side towards the hole stands up. */
  const lay = (wide: number, thick: number, r: number, a: number, lift: number, sunk = 0) => {
    const m = new THREE.Mesh(shard(rnd, wide, thick), tar), x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
    m.position.set(x, ground.at(x, z) + Math.sin(Math.abs(lift)) * wide * 0.3 + thick * 0.3 - sunk, z);
    m.quaternion.setFromAxisAngle(v(-Math.sin(a), 0, Math.cos(a)), lift).multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), rnd() * 6.28));
    pieces.add(m);
  };
  // The road has broken into plates that lean out of the hole, except where the way leads on.
  const ahead = Math.atan2(-Math.cos(source.start.yaw), -Math.sin(source.start.yaw));
  for (let i = 0; i < 15; i++) {
    const a = ((i + rnd() * 0.5) / 15) * 6.28, off = Math.abs(Math.atan2(Math.sin(a - ahead), Math.cos(a - ahead)));
    lay(0.7 + rnd() * 0.6, 0.13, CRATER.r - 0.25 + rnd() * 0.35, a, off < 0.4 ? 0.1 : 0.25 + rnd() * 0.3, 0.05);
  }
  for (let i = 0; i < 70; i++) { const size = 0.07 + rnd() * rnd() * 0.3; lay(size, size * (0.4 + rnd() * 0.4), 0.9 + rnd() ** 0.8 * 5, rnd() * 6.28, (rnd() - 0.5) * 1.2); }
  root.add(freeze(pieces));
  return root;
}
