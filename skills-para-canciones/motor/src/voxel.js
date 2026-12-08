// Voxel ("3D pixel-art") rendering: every lit pixel of a sprite / glyph becomes a cube.
// One InstancedMesh per object; assembly / explosion / glitch are done in the vertex shader
// so they are cheap and depend only on uniforms (pure functions of time).
import * as THREE from 'three';
import { rng } from './util.js';
import { rasterText } from './font.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);

const VERT = /* glsl */`
attribute vec4 aRand;
attribute float aGlow;
uniform float uAssemble, uScatter, uStagger, uStagRand, uMinX, uMaxX;
uniform float uExplode, uExplodeForce, uGravity, uForward;
uniform vec3 uCenter;
uniform float uTime, uWave, uWaveFreq, uJitter, uSpin;
varying vec3 vColor; varying vec3 vN; varying vec2 vUv; varying float vGlow; varying float vDepth; varying float vFade;

vec3 rotAxis(vec3 p, vec3 ax, float a){ float c=cos(a), s=sin(a); return p*c + cross(ax,p)*s + ax*dot(ax,p)*(1.0-c); }
float h(float n){ return fract(sin(n*91.345)*47453.5453); }

void main(){
  vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
  vec3 p = position;
  vec3 nrm = normal;
  // --- assembly: cubes fly in from scattered positions, left-to-right stagger ---
  float xn = clamp((ip.x - uMinX) / max(uMaxX - uMinX, 1e-4), 0.0, 1.0);
  float stag = mix(xn, aRand.w, uStagRand);
  float s = clamp(uAssemble * (1.0 + uStagger) - stag * uStagger, 0.0, 1.0);
  float es = 1.0 - pow(1.0 - s, 3.0);
  float un = 1.0 - es;
  vec3 ax = normalize(aRand.xyz + vec3(0.001, 0.002, 0.003));
  // --- explosion ---
  float e = max(uExplode, 0.0);
  float ang = un * (3.0 + 5.0 * aRand.w) + e * (4.0 + 9.0 * aRand.w) + uSpin * aRand.w;
  float shrink = (1.0 - smoothstep(0.45, 1.0, e * (0.65 + 0.7 * aRand.w))) * (0.25 + 0.75 * es);
  vFade = shrink;
  // local cube transform (scale from instanceMatrix) then extra rotation
  vec4 lp = instanceMatrix * vec4(p, 1.0) - vec4(ip, 0.0);
  lp.xyz = rotAxis(lp.xyz * max(shrink, 0.0001), ax, ang);
  nrm = rotAxis(normalize(mat3(instanceMatrix) * nrm), ax, ang);
  vec3 pos = ip;
  pos += aRand.xyz * uScatter * un * un + vec3(0.0, 0.0, uScatter * 0.8 * un * (0.5 + aRand.w));
  vec3 dir = normalize((ip - uCenter) * 0.12 + aRand.xyz * 0.9 + vec3(0.0, 0.0, uForward));
  pos += dir * uExplodeForce * (0.35 + aRand.w) * e + vec3(0.0, -uGravity * e * e, 0.0);
  pos.y += sin(ip.x * uWaveFreq + uTime * 7.0) * uWave;
  pos.x += (h(floor(ip.y * 0.5) + floor(uTime * 24.0) * 13.0) - 0.5) * uJitter;
  vec4 wp = modelMatrix * vec4(pos + lp.xyz, 1.0);
  vN = normalize(mat3(modelMatrix) * nrm);
  vColor = instanceColor; vUv = uv; vGlow = aGlow;
  vec4 mv = viewMatrix * wp;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */`
uniform vec3 uFogColor; uniform float uFogNear, uFogFar, uOpacity, uGlowAdd, uEdge, uFlash;
uniform vec3 uTint; uniform float uTintMix; uniform vec3 uLightDir; uniform float uAmbient;
varying vec3 vColor; varying vec3 vN; varying vec2 vUv; varying float vGlow; varying float vDepth; varying float vFade;
void main(){
  if (vFade <= 0.002) discard;
  vec3 n = normalize(vN);
  float diff = clamp(dot(n, normalize(uLightDir)), 0.0, 1.0);
  float shade = uAmbient + (1.0 - uAmbient) * diff;
  shade *= 0.92 + 0.08 * n.y;
  vec2 e2 = min(vUv, 1.0 - vUv);
  float edge = smoothstep(0.0, 0.11, min(e2.x, e2.y));
  vec3 base = mix(vColor, uTint, uTintMix);
  vec3 col = base * shade * mix(1.0 - uEdge, 1.0, edge);
  col += base * (vGlow + uGlowAdd);
  col = mix(col, vec3(1.0), uFlash);
  float f = smoothstep(uFogNear, uFogFar, vDepth);
  col = mix(col, uFogColor, f);
  gl_FragColor = vec4(col, uOpacity);
}`;

export function voxelMaterial(opts = {}) {
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uAssemble: { value: 1 }, uScatter: { value: 30 }, uStagger: { value: 0.6 }, uStagRand: { value: 0.35 },
      uMinX: { value: 0 }, uMaxX: { value: 1 },
      uExplode: { value: 0 }, uExplodeForce: { value: 60 }, uGravity: { value: 25 }, uForward: { value: 0.6 },
      uCenter: { value: new THREE.Vector3() },
      uTime: { value: 0 }, uWave: { value: 0 }, uWaveFreq: { value: 0.5 }, uJitter: { value: 0 }, uSpin: { value: 0 },
      uFogColor: { value: new THREE.Color(opts.fog || '#000000') }, uFogNear: { value: opts.fogNear ?? 200 }, uFogFar: { value: opts.fogFar ?? 400 },
      uOpacity: { value: 1 }, uGlowAdd: { value: 0 }, uEdge: { value: opts.edge ?? 0.22 }, uFlash: { value: 0 },
      uTint: { value: new THREE.Color('#ffffff') }, uTintMix: { value: 0 },
      uLightDir: { value: new THREE.Vector3(0.35, 0.8, 0.6) }, uAmbient: { value: opts.ambient ?? 0.55 },
    },
    transparent: !!opts.transparent,
    depthWrite: opts.depthWrite ?? true,
  });
  return m;
}

/**
 * Build an InstancedMesh from a list of voxels {x,y,z,sx,sy,sz,c:Color,g:glow}.
 */
export function voxelMesh(vox, opts = {}) {
  const mat = opts.material || voxelMaterial(opts);
  const GEO = opts.geometry || BOX;
  const mesh = new THREE.InstancedMesh(GEO, mat, Math.max(1, vox.length));
  mesh.count = vox.length;
  const d = new THREE.Object3D();
  const rand = new Float32Array(Math.max(1, vox.length) * 4);
  const glow = new Float32Array(Math.max(1, vox.length));
  const R = rng(opts.seed ?? 1234);
  let minX = Infinity, maxX = -Infinity;
  vox.forEach((v, i) => {
    d.position.set(v.x, v.y, v.z || 0);
    d.scale.set(v.sx ?? 1, v.sy ?? 1, v.sz ?? 1);
    d.rotation.set(0, 0, 0);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    mesh.setColorAt(i, v.c);
    rand[i * 4] = R() * 2 - 1; rand[i * 4 + 1] = R() * 2 - 1; rand[i * 4 + 2] = R() * 2 - 1; rand[i * 4 + 3] = R();
    glow[i] = v.g || 0;
    minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
  });
  if (!vox.length) mesh.setColorAt(0, new THREE.Color(0));
  mesh.geometry = GEO.clone();
  mesh.geometry.setAttribute('aRand', new THREE.InstancedBufferAttribute(rand, 4));
  mesh.geometry.setAttribute('aGlow', new THREE.InstancedBufferAttribute(glow, 1));
  mat.uniforms.uMinX.value = minX; mat.uniforms.uMaxX.value = maxX;
  mesh.frustumCulled = false;
  mesh.userData.vox = vox;
  return mesh;
}

// ---------------------------------------------------------------- sprites
const colorCache = new Map();
export function col(hex) {
  if (!colorCache.has(hex)) colorCache.set(hex, new THREE.Color(hex));
  return colorCache.get(hex);
}

/** distance (in pixels, chessboard) from each lit pixel to the nearest empty pixel */
function distanceField(mask, w, h) {
  const D = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) D[y * w + x] = mask[y * w + x] ? 1e6 : 0;
  const get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : D[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (D[y * w + x]) D[y * w + x] = Math.min(D[y * w + x], get(x - 1, y) + 1, get(x, y - 1) + 1, get(x - 1, y - 1) + 1, get(x + 1, y - 1) + 1);
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) if (D[y * w + x]) D[y * w + x] = Math.min(D[y * w + x], get(x + 1, y) + 1, get(x, y + 1) + 1, get(x + 1, y + 1) + 1, get(x - 1, y + 1) + 1);
  return D;
}

/**
 * sprite: {rows:[...], pal:{char:'#hex' | {c:'#hex', g:glow}}}
 * opts: depth: base depth, puff: extra depth per pixel from the edge, puffMax, outline:'#hex', glow
 */
export function spriteVoxels(sprite, opts = {}) {
  const rows = sprite.rows;
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const ch = rows[y][x]; if (ch && ch !== '.' && ch !== ' ') mask[y * w + x] = 1; }
  const D = distanceField(mask, w, h);
  const depth = opts.depth ?? 1, puff = opts.puff ?? 0.55, puffMax = opts.puffMax ?? 4;
  const out = [];
  const cx = (w - 1) / 2, cy = (h - 1) / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    const ch = rows[y][x];
    let p = sprite.pal[ch];
    if (p === undefined) continue;
    if (typeof p === 'string') p = { c: p };
    const dz = depth + Math.min(D[y * w + x] - 1, puffMax) * puff;
    out.push({ x: x - cx, y: cy - y, z: 0, sz: dz, c: col(p.c), g: (p.g ?? 0) + (opts.glow ?? 0), px: x, py: y });
  }
  if (opts.outline) {
    const oc = col(opts.outline);
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      const inside = x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x];
      if (inside) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && mask[yy * w + xx]) { near = true; break; }
      }
      if (near) out.push({ x: x - cx, y: cy - y, z: -0.25, sz: Math.max(0.6, depth * 0.8), c: oc, g: 0, outline: true });
    }
  }
  if (opts.scale) for (const v of out) { v.x *= opts.scale; v.y *= opts.scale; v.z *= opts.scale; v.sx = opts.scale; v.sy = opts.scale; v.sz *= opts.scale; }
  return { vox: out, w, h };
}

export function spriteMesh(sprite, opts = {}) {
  const { vox, w, h } = spriteVoxels(sprite, opts);
  const m = voxelMesh(vox, opts);
  m.userData.w = w; m.userData.h = h;
  return m;
}

// ---------------------------------------------------------------- text
/**
 * Voxel text in the pixel font. Colors: gradient top->bottom, optional outline.
 * returns mesh with userData.w/h in voxel units (centered on origin).
 */
export function textVoxels(text, opts = {}) {
  const { bits, w, h } = rasterText(text);
  const top = new THREE.Color(opts.top || '#ffffff');
  const bot = new THREE.Color(opts.bottom || opts.top || '#ffffff');
  const depth = opts.depth ?? 2;
  const out = [];
  const cx = (w - 1) / 2, cy = (h - 1) / 2;
  let y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (bits[y * w + x]) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!bits[y * w + x]) continue;
    const k = y1 > y0 ? (y - y0) / (y1 - y0) : 0;
    const c = top.clone().lerp(bot, k);
    if (opts.shine && y - y0 <= 0) c.lerp(new THREE.Color('#ffffff'), opts.shine);
    out.push({ x: x - cx, y: cy - y, z: 0, sz: depth, c, g: opts.glow ?? 0 });
  }
  if (opts.outline) {
    const oc = col(opts.outline);
    const ow = opts.outlineWidth ?? 1;
    for (let y = -ow; y < h + ow; y++) for (let x = -ow; x < w + ow; x++) {
      if (x >= 0 && y >= 0 && x < w && y < h && bits[y * w + x]) continue;
      let near = false;
      for (let dy = -ow; dy <= ow && !near; dy++) for (let dx = -ow; dx <= ow; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && bits[yy * w + xx]) { near = true; break; }
      }
      if (near) out.push({ x: x - cx, y: cy - y, z: -depth * 0.35, sz: depth * 0.9, c: oc, g: 0 });
    }
  }
  if (opts.shadow) {
    // hard pixel drop-shadow (down-right), like classic pixel lettering
    const sc = col(opts.shadow);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!bits[y * w + x]) continue;
      const xx = x + 1, yy = y + 1;
      if (xx < w && yy < h && bits[yy * w + xx]) continue;
      out.push({ x: xx - cx, y: cy - yy, z: -depth * 0.5, sz: depth * 0.6, c: sc, g: 0 });
    }
  }
  return { vox: out, w, h };
}

export function textMesh(text, opts = {}) {
  const { vox, w, h } = textVoxels(text, opts);
  const m = voxelMesh(vox, opts);
  m.userData.w = w; m.userData.h = h; m.userData.text = text;
  return m;
}
