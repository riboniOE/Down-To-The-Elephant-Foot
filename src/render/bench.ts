import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { freeze } from './scenery';
import { NOISE, type P3 } from './sculpt';

/** Metal, paint or wood that has been used for forty years: bare on the edges, dirty in the corners. */
export function worn(color: number, { metal = 0.85, rough = 0.42, under = 0x8f9296, wear = 1, rust = 0.35, grain = 0 } = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { under: { value: new THREE.Color(under) }, wear: { value: wear }, rust: { value: rust }, grain: { value: grain } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying vec3 vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vFace = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; varying vec3 vFace; uniform vec3 under; uniform float wear, rust, grain;
${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float big = soft3(vRest * 17.0), small = soft3(vRest * 85.0 + 3.0), dust = soft3(vRest * 260.0);
// The tighter a surface bends, the more hands and straps have rubbed it.
float bend = length(fwidth(vFace)) / max(length(fwidth(vRest)), 1e-5);
float bare = clamp(smoothstep(70.0, 170.0, bend) * (0.35 + small) + smoothstep(0.79, 0.86, small * 0.6 + big * 0.4) * 0.7, 0.0, 1.0) * wear;
float red = smoothstep(0.62, 0.85, big * 0.65 + small * 0.35) * rust;
// Grain of wood, along the gun.
float vein = soft3(vRest * vec3(150.0, 150.0, 9.0)) * grain;
diffuseColor.rgb *= 0.72 + 0.38 * big + 0.22 * dust - vein * 0.55;
diffuseColor.rgb = mix(diffuseColor.rgb, under * (0.7 + 0.4 * dust), bare);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.055, 0.02) * (0.6 + dust), red);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + (dust - 0.5) * 0.25 + red * 0.4 - bare * 0.12, 0.12, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(max(metalness, bare * 0.9), 0.05, red);');
  };
  m.customProgramCacheKey = () => 'worn';
  return m;
}

export const V = (p: P3) => new THREE.Vector3(...p);

/** Puts parts together. Everything of one material ends up in one mesh. */
export class Bench {
  readonly group = new THREE.Group();

  /** `smooth` rounds what is bent from sheet, for things that are seen whole and against the light. */
  constructor(readonly smooth = false) {}

  add(material: THREE.Material, geometry: THREE.BufferGeometry, at: P3 = [0, 0, 0], turn: P3 = [0, 0, 0]): THREE.Mesh {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(...at);
    m.rotation.set(...turn);
    this.group.add(m);
    return m;
  }

  block(material: THREE.Material, size: P3, at: P3, turn?: P3, round = 0.012): THREE.Mesh {
    return this.add(material, new RoundedBoxGeometry(...size, 3, Math.min(round, Math.min(...size) * 0.49)), at, turn);
  }

  /** Something turned on a lathe: pairs of place along the axis and radius, from `a` towards `b`. */
  lathe(material: THREE.Material, a: P3, b: P3, profile: [number, number][], sides = 28): THREE.Mesh {
    const from = V(a), dir = V(b).sub(from), long = dir.length();
    const m = this.add(material, new THREE.LatheGeometry(profile.map(([t, r]) => new THREE.Vector2(r, t * long)), sides), a);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return m;
  }

  tube(material: THREE.Material, a: P3, b: P3, r: number, sides = 18): THREE.Mesh {
    return this.lathe(material, a, b, [[0, 0], [0, r * 0.86], [0.004, r], [0.996, r], [1, r * 0.86], [1, 0]], sides);
  }

  cable(material: THREE.Material, points: P3[], r: number): THREE.Mesh {
    return this.add(material, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(V)), points.length * 7, r, 9));
  }

  /** A flat shape seen from the side, `wide` thick and with rounded edges. Points are [z, y]. */
  plate(material: THREE.Material, outline: [number, number][], wide: number, x = 0, bevel = 0.008): THREE.Mesh {
    const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(-z, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: wide - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 });
    return this.add(material, g.translate(0, 0, bevel - wide / 2).rotateY(Math.PI / 2), [x, 0, 0]);
  }

  done(): THREE.Group { return freeze(this.group); }
}
