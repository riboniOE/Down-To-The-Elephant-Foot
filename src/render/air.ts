/** Air, light and sky of the last pictures. Everything out there shares them: whatever is far away melts into the same morning. */
import * as THREE from 'three';
import { FARTHEST } from './depth';

export interface Air {
  sun: { value: THREE.Vector3 }; light: { value: THREE.Color };
  /** The sky above, the sky at the horizon, and the mist. */
  high: { value: THREE.Color }; low: { value: THREE.Color }; mist: { value: THREE.Color };
  /** How thick the mist lies on the ground, and how thick the air is everywhere. */
  thick: { value: number }; thin: { value: number };
  /** How strongly the disc of the sun shows, and how much of the sky is cloud. */
  disc: { value: number }; cloud: { value: number };
  time: { value: number };
  /** 0 is the red forest, 1 a green one. */
  fresh: { value: number };
  /** Whether the dome stands and throws its shadow, and where its middle is. */
  whole: { value: number }; middle: { value: THREE.Vector3 };
  /** The fire: where, and how bright. */
  fire: { value: THREE.Vector4 };
}
export const newAir = (): Air => ({
  sun: { value: new THREE.Vector3(0.93, 0.13, 0.34).normalize() }, light: { value: new THREE.Color(1.9, 1.02, 0.5) },
  high: { value: new THREE.Color(0.1, 0.2, 0.38) }, low: { value: new THREE.Color(0.85, 0.5, 0.32) }, mist: { value: new THREE.Color(0.5, 0.36, 0.3) },
  thick: { value: 0.0042 }, thin: { value: 0.00028 }, disc: { value: 1 }, cloud: { value: 0.5 }, time: { value: 0 }, fresh: { value: 0 }, whole: { value: 1 }, middle: { value: new THREE.Vector3() }, fire: { value: new THREE.Vector4() },
});

/** What every shader out there knows. */
export const AIR = `
uniform vec3 sun, light, high, low, mist, middle; uniform float thick, thin, disc, cloud, time, fresh, whole; uniform vec4 fire;
float dots(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dots(i), dots(i + vec2(1, 0)), f.x), mix(dots(i + vec2(0, 1)), dots(i + vec2(1, 1)), f.x), f.y); }
float billow(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * soft(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s / 0.94; }
/** The sky without clouds. */
vec3 heaven(vec3 d) {
  float up = clamp(d.y, 0.0, 1.0), s = max(dot(d, sun), 0.0);
  vec3 c = mix(low, high, smoothstep(0.0, 0.62, pow(up, 0.62)));
  return c + light * (pow(s, 5.0) * 0.14 + pow(s, 34.0) * 0.3) * disc;
}
vec3 haze(vec3 d) { float s = max(dot(d, sun), 0.0); return mix(mist, low, 0.3) * (0.62 + 0.38 * smoothstep(-0.6, 0.7, dot(d, sun))) + light * (pow(s, 5.0) * 0.13 + pow(s, 26.0) * 0.24) * disc; }
/** What is left of a colour on its way to the eye. */
vec3 through(vec3 c, vec3 w) {
  vec3 d = w - cameraPosition; float l = length(d); d /= max(l, 0.001);
  const float FALL = 0.026; float dy = abs(d.y) < 0.0005 ? 0.0005 : d.y;
  float on = thick * exp(-max(cameraPosition.y - middle.y, 0.0) * FALL) * (1.0 - exp(-clamp(dy * FALL * l, -30.0, 30.0))) / (dy * FALL);
  on *= 0.55 + 0.9 * soft(w.xz * 0.006 + time * 0.01);
  return mix(c, haze(d), 1.0 - exp(-max(on, 0.0) - thin * l));
}
/** Whether a place lies in the long shadow of the dome. */
float shadow(vec3 w) {
  if (whole < 0.5) return 1.0;
  vec3 p = w - middle; vec2 half_ = vec2(81.0, 128.0), a = (-half_ - p.xz) / sun.xz, b = (half_ - p.xz) / sun.xz, n = min(a, b), f = max(a, b);
  float from = max(max(n.x, n.y), 0.0), to = min(f.x, f.y), most = -1.0;
  if (to <= from) return 1.0;
  for (int i = 0; i < 5; i++) { vec3 q = p + sun * mix(from, to, (float(i) + 0.5) / 5.0); most = max(most, 108.0 * (1.0 - pow(min(abs(q.z / 128.0), 1.0), 2.4)) - q.y); }
  return 1.0 - smoothstep(-3.0, 5.0, most) * smoothstep(0.0, 25.0, to - from);
}
/** Light of the fire on a place that faces this way. */
vec3 blaze(vec3 w, vec3 n) { vec3 d = fire.xyz - w; float l = length(d); return vec3(1.0, 0.42, 0.09) * fire.w * (0.35 + 0.65 * max(dot(n, d / l), 0.0)) / (1.0 + l * l / 60000.0); }
`;

/** Puts a usual material into this air. */
export function outdoors<T extends THREE.Material>(material: T, air: Air): T {
  const m = material.clone() as T;
  (m as unknown as { fog: boolean }).fog = false;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOut;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 o = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          o = instanceMatrix * o;
        #endif
        vOut = (modelMatrix * o).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOut;\n${AIR}`)
      .replace('#include <fog_fragment>', `
        #ifdef USE_COLOR
          #define OWN vColor.rgb
        #else
          #define OWN vec3(1.0)
        #endif
        gl_FragColor.rgb = through(gl_FragColor.rgb + diffuse * OWN * blaze(vOut, vec3(0.0, 0.3, 1.0)) * 0.3, vOut);`);
  };
  m.customProgramCacheKey = () => 'air';
  return m;
}

/** The same for everything in a group. */
export function setOut(root: THREE.Object3D, air: Air): THREE.Object3D {
  const known = new Map<THREE.Material, THREE.Material>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
    const m = o.material as THREE.Material;
    if (!known.has(m)) known.set(m, outdoors(m, air));
    o.material = known.get(m)!;
  });
  return root;
}

export function buildSky(air: Air): THREE.Mesh {
  const vault = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: air as unknown as Record<string, THREE.IUniform>,
    vertexShader: `varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); ${FARTHEST} }`,
    fragmentShader: `varying vec3 d; ${AIR}
      void main() {
        vec3 n = normalize(d); float up = max(n.y, 0.0), s = max(dot(n, sun), 0.0);
        vec3 c = heaven(n);
        // Long banks of cloud, which the low sun lights from below and from the side.
        vec2 p = n.xz / (up + 0.11) * vec2(0.62, 0.95) + time * 0.003;
        float a = billow(p + billow(p * 0.6) * 0.8), b = billow(p + normalize(sun.xz) * 0.22 + billow(p * 0.6) * 0.8);
        float full = smoothstep(1.02 - cloud, 1.34 - cloud, a + 0.25) * smoothstep(0.015, 0.14, up), lit = clamp((a - b) * 3.2 + 0.42, 0.0, 1.0);
        vec3 body = mix(high * 0.62 + mist * 0.34, light * (0.26 + 0.62 * pow(s, 3.0)) + low * 0.3, lit * (1.0 - up * 0.5));
        c = mix(c, body, full * 0.88);
        c += light * light * smoothstep(0.99984, 0.9999, dot(n, sun)) * 3.4 * disc * (1.0 - full * 0.5);
        c = mix(c, haze(n), exp(-up * 21.0));
        gl_FragColor = vec4(c + vec3(1.0, 0.42, 0.09) * fire.w * 0.05 * exp(-up * 3.0), 1.0);
      }`,
  }));
  vault.frustumCulled = false;
  // Drawn after everything solid, so that only the open sky costs anything.
  vault.renderOrder = 1;
  return vault;
}
