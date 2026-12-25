/** The forest from far away: thousands of painted trees that always turn to the viewer. Each is only two triangles. */
import * as THREE from 'three';
import { AIR, type Air } from './air';
import { canvas, speck, type Ctx } from './textures';

/** One tree in the picture is this many units wide and high. */
const W = 64, H = 128;
/** Red holds how light a leaf is. Blue marks wood, which keeps its own colour. */
const leaf = (l: number) => `rgb(${l | 0},${l | 0},0)`, wood = (l: number) => `rgb(${l | 0},${l | 0},255)`;

function limb(g: Ctx, x0: number, y0: number, x1: number, y1: number, wide: number, light: number): void {
  g.strokeStyle = wood(light); g.lineWidth = wide; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
}
/** A ball of leaves: dark below, light on top. */
function tuft(g: Ctx, r: () => number, x: number, y: number, size: number, n: number, light: number): void {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * size, dx = Math.cos(a) * d, dy = Math.sin(a) * d * 0.72;
    g.fillStyle = leaf(Math.min(255, Math.max(24, light * (0.72 - dy / size * 0.42) * (0.7 + r() * 0.6))));
    speck(g, x + dx, y + dy, 0.9 + r() * 1.5, 0.7 + r() * 1.1);
  }
}
const spruce = (g: Ctx, r: () => number) => {
  limb(g, 32, 127, 32, 12, 2, 70);
  for (let y = 5; y < 119; y += 1.7) {
    const wide = 2 + (y / 119) ** 0.86 * 25 * (0.74 + 0.26 * Math.sin(y * 0.62 + r() * 0.8));
    for (let i = 0; i < 9; i++) {
      const s = r() < 0.5 ? -1 : 1, l = wide * (0.35 + r() * 0.65);
      g.strokeStyle = leaf(70 + (1 - i / 9) * 95 * (0.6 + r() * 0.7) * (0.75 + 0.25 * s * -1)); g.lineWidth = 0.7 + r() * 0.6;
      g.beginPath(); g.moveTo(32 + s * l * 0.2, y - 1); g.quadraticCurveTo(32 + s * l * 0.6, y - 1.5, 32 + s * l, y + 2.5 + r() * 3); g.stroke();
    }
  }
};
const pine = (g: Ctx, r: () => number) => {
  limb(g, 31, 127, 33, 30, 2.6, 120);
  for (let i = 0; i < 7; i++) limb(g, 32, 66 - i * 6, 32 + (i % 2 ? 1 : -1) * (13 - i), 56 - i * 6, 1, 95);
  for (let i = 0; i < 17; i++) { const k = i / 16, y = 64 - k * 50, s = i % 2 ? 1 : -1; tuft(g, r, 32 + s * (4 + r() * 15) * (1 - k * 0.7), y, 10 - k * 3, 150, 165); }
};
const birch = (g: Ctx, r: () => number) => {
  limb(g, 31, 127, 33, 22, 2, 235);
  for (let i = 0; i < 16; i++) { g.fillStyle = wood(40); speck(g, 30.4 + r() * 2, 60 + r() * 64, 1.7, 0.8); }
  for (let i = 0; i < 9; i++) limb(g, 32, 84 - i * 7, 32 + (i % 2 ? 1 : -1) * (15 - i), 66 - i * 6, 0.8, 130);
  for (let i = 0; i < 26; i++) { const k = i / 25, a = r() * 6.283; tuft(g, r, 32 + Math.cos(a) * 17 * Math.sin(0.5 + k * 2.4) * r() ** 0.4, 90 - k * 78, 6.5, 62, 190); }
};
const oak = (g: Ctx, r: () => number) => {
  limb(g, 32, 127, 32, 78, 4.2, 80);
  for (const [x, y] of [[14, 62], [50, 58], [24, 44], [42, 40]]) limb(g, 32, 84, x, y, 1.8, 75);
  for (let i = 0; i < 26; i++) { const a = i * 2.4, d = Math.sqrt(i / 26) * 21; tuft(g, r, 32 + Math.cos(a) * d, 57 + Math.sin(a) * d * 1.18, 9.5, 130, 175); }
};

let atlas: THREE.CanvasTexture | null = null;
function picture(): THREE.CanvasTexture {
  if (atlas) return atlas;
  atlas = canvas(W * 4, H, (g, r) => { [spruce, pine, birch, oak].forEach((draw, i) => { g.save(); g.beginPath(); g.rect(i * W, 0, W, H); g.clip(); g.translate(i * W, 0); draw(g, r); g.restore(); }); }, 77);
  atlas.colorSpace = THREE.NoColorSpace;
  atlas.wrapS = atlas.wrapT = THREE.ClampToEdgeWrapping;
  return atlas;
}

export interface Stand { x: number; z: number; high: number; /** 0 spruce, 1 pine, 2 birch, 3 oak. */ kind: number; /** 0 to 1: its own shade, and how late it turns green. */ tone: number; red: boolean }

export function buildForest(list: Stand[], air: Air): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('uv', quad.getAttribute('uv'));
  const at = new Float32Array(list.length * 3), look = new Float32Array(list.length * 3);
  list.forEach((t, i) => { at.set([t.x, t.z, t.high], i * 3); look.set([t.kind, t.tone, t.red ? 1 : 0], i * 3); });
  g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 3));
  g.setAttribute('look', new THREE.InstancedBufferAttribute(look, 3));
  g.instanceCount = list.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...air, picture: { value: picture() } } as unknown as Record<string, THREE.IUniform>,
    vertexShader: `attribute vec3 at, look; varying vec2 cell, leafy; varying vec3 w, vLook, side; varying float shade; ${AIR}
      void main() {
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        // Seen from above a crown is as round as from the side.
        up = normalize(mix(vec3(0.0, 1.0, 0.0), up, 0.55));
        vec3 foot = (modelMatrix * vec4(at.x, 0.0, at.y, 1.0)).xyz;
        float wide = at.z * (look.x > 2.5 ? 0.62 : 0.5) * (0.85 + 0.3 * fract(look.y * 7.0)), flip = fract(look.y * 13.0) > 0.5 ? -1.0 : 1.0;
        w = foot + right * position.x * wide + up * position.y * at.z;
        w.xz += sun.zx * sin(time * 1.3 + look.y * 40.0) * position.y * position.y * 0.12;
        leafy = vec2(position.x * 2.0, position.y); side = right; vLook = look;
        cell = vec2((look.x + 0.5 + position.x * flip * 0.98) / 4.0, uv.y);
        shade = shadow(foot + vec3(0.0, at.z * 0.6, 0.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `varying vec2 cell, leafy; varying vec3 w, vLook, side; varying float shade; uniform sampler2D picture; ${AIR}
      void main() {
        vec4 t = texture2D(picture, cell);
        if (t.a < 0.38) discard;
        vec3 q = t.rgb / t.a; float l = q.r * q.r, tone = vLook.y;
        bool needles = vLook.x < 1.5;
        // Autumn, the forest that the first cloud killed, and the green that comes back.
        vec3 autumn = needles ? mix(vec3(0.075, 0.11, 0.05), vec3(0.11, 0.13, 0.055), tone) : mix(vec3(0.42, 0.24, 0.05), vec3(0.34, 0.12, 0.035), tone);
        if (vLook.z > 0.5) autumn = mix(vec3(0.33, 0.1, 0.035), vec3(0.24, 0.11, 0.05), tone);
        vec3 spring = needles ? mix(vec3(0.06, 0.13, 0.05), vec3(0.1, 0.17, 0.05), tone) : mix(vec3(0.17, 0.27, 0.05), vec3(0.12, 0.23, 0.06), tone);
        vec3 base = mix(autumn, spring, clamp(fresh * 1.7 - tone * 0.7, 0.0, 1.0)) * (0.75 + 0.5 * fract(tone * 29.0)) * l * 2.6;
        base = mix(base, vec3(l * 0.42, l * 0.38, l * 0.34), smoothstep(0.5, 0.9, q.b));
        vec3 eye = normalize(cameraPosition - w), n = normalize(side * leafy.x * 1.1 + eye * 0.55 + vec3(0.0, leafy.y * 1.1 - 0.25, 0.0));
        float open = mix(0.3, 1.0, smoothstep(0.0, 0.75, leafy.y)), face = clamp(dot(n, sun) * 0.62 + 0.38, 0.0, 1.0), behind = pow(max(dot(-eye, sun), 0.0), 3.0);
        vec3 c = base * ((high * 1.0 + low * 0.34) * open + light * shade * open * (face * face * 1.25 + behind * 0.9) + blaze(w, n) * 1.4);
        gl_FragColor = vec4(through(c, w), 1.0);
      }`,
  }));
  m.frustumCulled = false;
  return m;
}
