import * as THREE from 'three';
import { LENSES, type Bend } from './anomalies';

/** The most lines of picture height, and the fewest that still look clean. */
const MOST = 1080, FEWEST = 330;

const FRAGMENT = `
varying vec2 at; uniform sampler2D picture; uniform vec2 size;
uniform float time, unit, noise, hurt, gain, dead, fog, drift;
// Places where space is bent: middle, radius and trembling, then how much it turns and draws in.
uniform vec4 lens[LENSES]; uniform vec2 bend[LENSES];
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float bayer(vec2 p) { ivec2 i = ivec2(mod(p, 4.0)); int n = i.x + i.y * 4;
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return (float(m[n]) + 0.5) / 16.0 - 0.5; }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float cloud(vec2 p) { return soft(p) * 0.55 + soft(p * 2.1 + 7.3) * 0.3 + soft(p * 4.3 + 3.1) * 0.15; }
void main() {
  vec2 uv = at;
  float tick = floor(time * 14.0);
  float wide = size.x / size.y;
  for (int i = 0; i < LENSES; i++) {
    if (lens[i].z <= 0.0) continue;
    vec2 d = (uv - lens[i].xy) * vec2(wide, 1.0);
    float k = max(0.0, 1.0 - length(d) / lens[i].z);
    k *= k;
    float a = bend[i].x * k, s = sin(a), o = cos(a);
    d = mat2(o, s, -s, o) * d * (1.0 + bend[i].y * k);
    d += vec2(sin(at.y * 95.0 / lens[i].z * 0.35 - time * 13.0), cos(at.x * 70.0 / lens[i].z * 0.35 + time * 9.0)) * 0.022 * lens[i].z * lens[i].w * k;
    uv = lens[i].xy + d / vec2(wide, 1.0);
  }
  // Interference pulls bands of the picture sideways.
  float band = hash(vec2(floor(uv.y * 26.0), tick));
  float tear = step(1.0 - noise * noise * 0.35, band);
  uv.x += tear * (hash(vec2(tick, floor(uv.y * 26.0))) - 0.5) * 0.09 * noise;
  uv.x += sin(uv.y * 90.0 + time * 22.0) * 0.0012 * noise;
  vec2 split = (uv - 0.5) * (0.0015 + 0.012 * noise * noise + 0.012 * hurt);
  vec3 c = vec3(texture2D(picture, uv + split).r, texture2D(picture, uv).g, texture2D(picture, uv - split).b);
  c *= gain;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  vec2 px = at * size;
  // Grain and specks keep their size on every screen.
  float grain = hash(floor(px / unit) + fract(time) * 100.0);
  c += (grain - 0.5) * (0.035 + 0.22 * noise * noise);
  // Ionising specks on the visor sensor.
  c += step(1.0 - 0.006 * noise * noise, hash(floor(px * 0.4 / unit) + tick)) * smoothstep(0.5, 0.25, length(fract(px * 0.4 / unit) - 0.5)) * vec3(0.7, 0.8, 0.6);
  float edge = length((at - 0.5) * vec2(1.05, 1.0));
  c *= 1.0 - smoothstep(0.42, 0.86, edge) * 0.7;
  // The green fog around the eyes of the monster. It creeps inwards as fog goes from 1 to 2.
  if (fog > 0.0) {
    vec2 q = (at - 0.5) * vec2(wide, 1.0) * 3.2;
    float swirl = cloud(q + vec2(drift * 0.11, -drift * 0.16));
    float wisp = cloud(q * 1.5 + swirl * 2.2 + vec2(-drift * 0.08, -drift * 0.23));
    // Nearer to a rectangle than the shading above, so that it lies along all four sides.
    vec2 side = abs(at - 0.5) * 2.0;
    float rim = pow(pow(side.x, 5.0) + pow(side.y, 5.0), 0.2);
    float thick = min(fog, 1.0) * smoothstep(0.62, 1.12, rim + (wisp - 0.5) * 0.62 + max(0.0, fog - 1.0) * 0.26);
    c = mix(c, mix(vec3(0.03, 0.09, 0.03), vec3(0.34, 0.56, 0.17), wisp * wisp * 1.5), thick * 0.93);
  }
  c = mix(c, vec3(0.55, 0.05, 0.02), hurt * smoothstep(0.15, 0.75, edge) * 0.8);
  float grey = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(c, vec3(grey * 0.8, grey * 0.35, grey * 0.25), dead);
  // Hides the steps between dark tones.
  c += bayer(px) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export class Post {
  readonly target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  });
  readonly uniforms = {
    picture: { value: this.target.texture }, size: { value: new THREE.Vector2() }, time: { value: 0 }, unit: { value: 1 },
    noise: { value: 0 }, hurt: { value: 0 }, gain: { value: 1.25 }, dead: { value: 0 }, fog: { value: 0 }, drift: { value: 0 },
    lens: { value: Array.from({ length: LENSES }, () => new THREE.Vector4()) }, bend: { value: Array.from({ length: LENSES }, () => new THREE.Vector2()) },
  };
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    // With fractions, distances stay exact up to the horizon, so that walls close behind each other do not flicker far away.
    if (renderer.capabilities.reversedDepthBuffer) { this.target.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType); this.target.resolveDepthBuffer = false; }
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, defines: { LENSES }, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    }));
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  private lines = MOST;

  /** Draws fewer lines from now on, which is quicker. False if there is nothing left to save. */
  coarser(): boolean {
    const before = this.lines;
    this.lines = Math.max(FEWEST, Math.round(Math.min(this.lines, this.target.height) * 0.82));
    return this.lines < before;
  }

  /** The size of the screen in its own dots. Smooths edges where the graphics card has the strength for it. */
  resize(width: number, height: number, smooth: boolean): void {
    const samples = smooth ? 4 : 0;
    if (this.target.samples !== samples) { this.target.dispose(); this.target.samples = samples; }
    const h = Math.min(this.lines, Math.round(height)), w = Math.round((h * width) / height);
    this.renderer.setSize(w, h, false);
    this.target.setSize(w, h);
    this.uniforms.size.value.set(w, h);
    this.uniforms.unit.value = Math.max(1, h / 540);
  }

  /** Bends the picture around these places, as this camera sees them. */
  bend(bends: Bend[], camera: THREE.PerspectiveCamera): void {
    const { lens, bend } = this.uniforms, tall = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), ahead = camera.getWorldDirection(new THREE.Vector3());
    lens.value.forEach((v, i) => {
      const b = bends[i], depth = b ? b.at.clone().sub(camera.position).dot(ahead) : 0;
      v.z = 0;
      if (!b || depth < 0.8) return;
      const p = b.at.clone().project(camera);
      v.set(p.x / 2 + 0.5, p.y / 2 + 0.5, Math.min(0.8, b.lens.radius / (depth * tall)), b.lens.shimmer * b.strength);
      bend.value[i].set(b.lens.swirl, b.lens.pinch).multiplyScalar(b.strength);
    });
  }

  show(): void {
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
  }
}
