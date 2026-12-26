/** Haze that takes the colour of the sky behind it, so that the land melts into the horizon and does not end in a hard line. */
import * as THREE from 'three';

/** Shared by everything that the haze reaches. `on` is 0 where the usual haze of one colour is wanted, `way` points to the reactor. */
export const beyond = { way: new THREE.Vector2(1, 0), on: 0, dark: 0, yellow: 0 };

/** The sky right above the horizon, in the direction `d`: the same colours as in SKY_FRAGMENT in scenery.ts. */
export const HORIZON_SKY = `
vec3 lowSky(vec3 d, vec2 way, float dark, float yellow) {
  vec3 q = normalize(vec3(d.x, 0.0, d.z));
  float glow = max(dot(vec3(dot(q.xz, way), q.y, 0.0), normalize(vec3(1.0, 0.16, 0.0))), 0.0);
  vec3 c = vec3(0.36, 0.23, 0.10) + vec3(0.42, 0.20, 0.05) * pow(glow, 7.0);
  c = mix(c, vec3(0.012, 0.02, 0.034) + vec3(0.30, 0.13, 0.05) * pow(glow, 5.0), dark);
  return mix(c, c * vec3(1.35, 1.12, 0.55) + vec3(0.06, 0.045, 0.0), yellow);
}`;

const { ShaderChunk, ShaderLib, UniformsLib } = THREE;
ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogWay;\n#endif\n';
ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogWay = mvPosition.xyz * mat3(viewMatrix);\n#endif\n';
ShaderChunk.fog_pars_fragment += `
#ifdef USE_FOG
  varying vec3 vFogWay;
  struct Beyond { vec2 way; float on, dark, yellow; };
  uniform Beyond beyond;
  ${HORIZON_SKY}
#endif
`;
ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  vec3 hazeColor = fogColor;
  float hazeDepth = vFogDepth;
  if (beyond.on > 0.0) {
    // Measured from the eye and not from the picture, so that nothing changes when the head turns.
    hazeDepth = mix(hazeDepth, length(vFogWay), beyond.on);
    hazeColor = mix(fogColor, lowSky(vFogWay, beyond.way, beyond.dark, beyond.yellow), beyond.on * smoothstep(90.0, 900.0, hazeDepth));
  }
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp(-fogDensity * fogDensity * hazeDepth * hazeDepth);
  #else
    float fogFactor = smoothstep(fogNear, fogFar, hazeDepth);
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColor, fogFactor);
#endif
`;
// Materials copy their settings when they are made. An object without a type of its own is not copied, so all of them read this one.
const setting = { value: beyond };
(UniformsLib.fog as Record<string, THREE.IUniform>).beyond = setting;
for (const { uniforms } of Object.values(ShaderLib)) if ('fogColor' in uniforms) uniforms.beyond = setting;

/** For the plant on the horizon, which the usual haze would hide: it stands with its foot in the mist, and its crown shows above it. */
export function misty(m: THREE.Material): void {
  m.onBeforeCompile = (s) => {
    s.uniforms.beyond = setting;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStands;').replace('#include <project_vertex>', '#include <project_vertex>\nvStands = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vStands;\nstruct Beyond { vec2 way; float on, dark, yellow; };\nuniform Beyond beyond;\n${HORIZON_SKY}`)
      .replace('#include <fog_fragment>', `
  vec3 off = vStands - cameraPosition;
  float mist = mix(0.2, 1.0, exp(-max(vStands.y - 6.0, 0.0) / 34.0)) * smoothstep(300.0, 1500.0, length(off));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, lowSky(off, beyond.way, beyond.dark, beyond.yellow), mist);`);
  };
}
