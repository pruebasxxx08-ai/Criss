// Post-processing: world compositing with transitions (portal zoom, whip pan, pixel dissolve,
// glitch, iris, radial zoom-blur), then bloom, then a final "lens" grade.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const W = 1080, H = 1920;

const COMPOSITE = /* glsl */`
uniform sampler2D tA, tB; uniform int uMode; uniform float uP; uniform vec2 uRes;
uniform vec2 uCenter; uniform float uRadius; uniform int uShape; uniform vec2 uDir;
uniform float uZoom, uRot; uniform vec2 uShake; uniform float uPixel, uRGB, uGlitch, uTime, uRadial, uFlash; uniform vec3 uFlashCol;
uniform vec3 uRimCol; uniform float uRim;
varying vec2 vUv;
float dot2(vec2 v){ return dot(v,v); }
float sdHeart(vec2 p){
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) return sqrt(dot2(p - vec2(0.25, 0.75))) - 0.35355;
  return sqrt(min(dot2(p - vec2(0.0, 1.0)), dot2(p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
}
float hash(float n){ return fract(sin(n) * 43758.5453); }
float sdStar5(vec2 p, float r, float rf){
  const vec2 k1 = vec2(0.809016994375, -0.587785252292);
  const vec2 k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}
float shapeSD(vec2 uv){
  vec2 d = (uv - uCenter) * vec2(uRes.x / uRes.y, 1.0);
  if (uShape == 1) { vec2 p = d / max(uRadius, 1e-4) * 0.9; p.y = -p.y; p.y += 0.55; return sdHeart(vec2(p.x, -p.y + 1.1)) * uRadius; }
  if (uShape == 2) { return (abs(d.x) + abs(d.y)) - uRadius; }
  if (uShape == 3) { return sdStar5(d, uRadius * 1.25, 0.45); }
  return length(d) - uRadius;
}
vec3 sampleRadial(sampler2D t, vec2 uv, float amt){
  if (amt <= 0.001) return texture2D(t, uv).rgb;
  vec3 acc = vec3(0.0); vec2 c = uCenter;
  for (int i = 0; i < 10; i++) { float k = float(i) / 9.0; acc += texture2D(t, c + (uv - c) * (1.0 - amt * k)).rgb; }
  return acc / 10.0;
}
vec3 sampleDir(sampler2D t, vec2 uv, vec2 dir){
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 10; i++) { float k = float(i) / 9.0 - 0.5; acc += texture2D(t, uv + dir * k).rgb; }
  return acc / 10.0;
}
vec3 compose(vec2 uv){
  vec3 a = vec3(0.0); vec3 bcol = vec3(0.0); float mixB = 0.0;
  if (uMode == 0) {
    a = sampleRadial(tA, uv, uRadial);
  } else if (uMode == 1) { // portal: B appears inside a shape that grows
    vec2 q = uv; vec2 blk = vec2(10.0) / uRes; q = (floor(q / blk) + 0.5) * blk;
    float sd = shapeSD(q);
    float rim = (1.0 - smoothstep(0.0, 0.018, abs(sd))) * uRim;
    if (sd < 0.0) { bcol = texture2D(tB, uv).rgb; mixB = 1.0; } else a = sampleRadial(tA, uv, uRadial);
    a += uRimCol * rim * 2.5; bcol += uRimCol * rim * 2.5;
  } else if (uMode == 2) { // whip pan: A leaves along uDir, B enters
    float e = uP;
    vec2 off = uDir * e;
    vec2 blur = uDir * 0.35 * sin(3.14159 * e);
    vec2 ua = uv + off, ub = uv + off - uDir;
    mixB = (ub.x >= 0.0 && ub.x <= 1.0 && ub.y >= 0.0 && ub.y <= 1.0) ? 1.0 : 0.0;
    if (mixB > 0.5) bcol = sampleDir(tB, ub, blur); else a = sampleDir(tA, ua, blur);
  } else if (uMode == 3) { // hard cut at p = 0.5
    mixB = step(0.5, uP);
    if (mixB > 0.5) bcol = sampleRadial(tB, uv, uRadial); else a = sampleRadial(tA, uv, uRadial);
  } else if (uMode == 4) { // glitch slices mixing A/B
    float sl = floor(uv.y * 26.0) + floor(uTime * 24.0) * 3.0;
    float r = hash(sl * 3.3);
    mixB = step(r, uP);
    if (mixB > 0.5) bcol = texture2D(tB, uv - vec2((hash(sl + 1.0) - 0.5) * 0.06, 0.0)).rgb;
    else a = texture2D(tA, uv + vec2((hash(sl) - 0.5) * 0.06, 0.0)).rgb;
  } else if (uMode == 5) { // iris: closes on A, opens on B (pixel shape)
    vec2 q = uv; vec2 blk = vec2(12.0) / uRes; q = (floor(q / blk) + 0.5) * blk;
    float sd = shapeSD(q);
    if (uP < 0.5) { a = texture2D(tA, uv).rgb * step(sd, 0.0); mixB = 0.0; }
    else { bcol = texture2D(tB, uv).rgb * step(sd, 0.0); mixB = 1.0; }
  }
  else if (uMode == 6) { // domain expansion: an ink circle with a burning rim swallows A, B lives inside
    vec2 d = (uv - uCenter) * vec2(uRes.x / uRes.y, 1.0);
    float r = length(d);
    float ang = atan(d.y, d.x);
    float edge = uRadius * (1.0 + 0.05 * sin(ang * 7.0 + uTime * 6.0) + 0.035 * sin(ang * 13.0 - uTime * 9.0) + 0.02 * sin(ang * 29.0 + uTime * 4.0));
    float sd = r - edge;
    float wave = exp(-pow(sd / 0.035, 2.0)) * 0.04;
    vec2 dir = d / max(r, 1e-4);
    vec2 uvA = uv - vec2(dir.x * uRes.y / uRes.x, dir.y) * wave;
    a = texture2D(tA, uvA).rgb * (1.0 - 0.8 * uP);
    vec2 q = uCenter + (uv - uCenter) * (0.7 + 0.3 * smoothstep(0.0, max(edge, 1e-3), r));
    bcol = texture2D(tB, q).rgb;
    mixB = 1.0 - smoothstep(-0.003, 0.003, sd);
    float rim = exp(-pow(sd / 0.010, 2.0)) * 3.2 + exp(-pow(sd / 0.05, 2.0)) * 0.6;
    vec3 rc = uRimCol * rim * uRim;
    a += rc; bcol += rc;
  } else if (uMode == 7) { // spin: the frame whirls (roulette) and swaps A -> B in the middle
    float sn = sin(3.14159 * uP);
    float base = (uP < 0.5 ? uP : uP - 1.0) * 3.14159;
    vec2 dd = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0) / (1.0 + 0.9 * sn);
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 9; i++) {
      float k = base + (float(i) / 8.0 - 0.5) * 0.5 * sn;
      float c = cos(k), s2 = sin(k);
      vec2 r2 = mat2(c, -s2, s2, c) * dd; r2.x /= uRes.x / uRes.y;
      vec2 u2 = r2 + 0.5;
      acc += uP < 0.5 ? texture2D(tA, u2).rgb : texture2D(tB, u2).rgb;
    }
    a = acc / 9.0; mixB = 0.0;
  }
  return mix(a, bcol, mixB);
}
void main(){
  vec2 uv = vUv;
  // global camera punch / shake / roll in screen space
  uv -= 0.5; uv.x *= uRes.x / uRes.y;
  float cr = cos(uRot), sr = sin(uRot); uv = mat2(cr, -sr, sr, cr) * uv;
  uv /= uZoom; uv.x /= uRes.x / uRes.y; uv += 0.5 + uShake;
  // glitch: horizontal slice displacement
  if (uGlitch > 0.0) {
    float sl = floor(uv.y * 38.0 + floor(uTime * 30.0) * 7.0);
    float r = hash(sl * 1.7 + floor(uTime * 30.0));
    if (r < uGlitch * 0.6) uv.x += (hash(sl) - 0.5) * 0.18 * uGlitch;
  }
  float pix = uPixel;
  if (pix > 1.0) { vec2 b = vec2(pix) / uRes; uv = (floor(uv / b) + 0.5) * b; }
  vec3 col = compose(uv);
  if (uRGB > 0.5) {
    vec2 o = vec2(uRGB, 0.0) / uRes;
    col.r = compose(uv + o).r;
    col.b = compose(uv - o).b;
  }
  col = mix(col, uFlashCol, uFlash);
  gl_FragColor = vec4(col, 1.0);
}`;

const GRADE = /* glsl */`
uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime, uCA, uVig, uGrain, uScan, uSat, uContrast, uLift;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 uv = vUv; vec2 d = uv - 0.5;
  float ca = uCA * (0.3 + dot(d, d) * 3.0);
  vec3 col;
  col.r = texture2D(tDiffuse, uv + d * ca).r;
  col.g = texture2D(tDiffuse, uv).g;
  col.b = texture2D(tDiffuse, uv - d * ca).b;
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, uSat);
  col = (col - 0.18) * uContrast + 0.18 + uLift;
  col *= 1.0 - uVig * smoothstep(0.25, 0.95, length(d * vec2(1.0, 0.75)) * 1.25);
  col *= 1.0 - uScan * (0.5 + 0.5 * sin(uv.y * uRes.y * 3.14159 / 3.0));
  col += (hash(uv * uRes + fract(uTime * 7.31) * 100.0) - 0.5) * uGrain;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`;

const QV = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class WorldPass extends Pass {
  constructor(renderer, samples = 4) {
    super();
    const o = { type: THREE.HalfFloatType, samples };
    this.rtA = new THREE.WebGLRenderTarget(W, H, o);
    this.rtB = new THREE.WebGLRenderTarget(W, H, o);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: QV, fragmentShader: COMPOSITE,
      uniforms: {
        tA: { value: this.rtA.texture }, tB: { value: this.rtB.texture }, uMode: { value: 0 }, uP: { value: 0 }, uRes: { value: new THREE.Vector2(W, H) },
        uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uRadius: { value: 0 }, uShape: { value: 0 }, uDir: { value: new THREE.Vector2(1, 0) },
        uZoom: { value: 1 }, uRot: { value: 0 }, uShake: { value: new THREE.Vector2() }, uPixel: { value: 1 }, uRGB: { value: 0 }, uGlitch: { value: 0 }, uTime: { value: 0 },
        uRadial: { value: 0 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color('#ffffff') }, uRimCol: { value: new THREE.Color('#ff9cd2') }, uRim: { value: 1 },
      },
      depthTest: false, depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.mat);
    this.A = null; this.B = null;
  }
  get u() { return this.mat.uniforms; }
  render(renderer, writeBuffer) {
    if (this.A) { renderer.setRenderTarget(this.rtA); renderer.clear(); renderer.render(this.A.scene, this.A.camera); }
    if (this.B) { renderer.setRenderTarget(this.rtB); renderer.clear(); renderer.render(this.B.scene, this.B.camera); }
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
}

export function gradeMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: QV, fragmentShader: GRADE,
    uniforms: {
      tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(W, H) }, uTime: { value: 0 }, uCA: { value: 0.004 }, uVig: { value: 0.35 },
      uGrain: { value: 0.022 }, uScan: { value: 0.018 }, uSat: { value: 1.12 }, uContrast: { value: 1.06 }, uLift: { value: 0.0 },
    },
  });
}
