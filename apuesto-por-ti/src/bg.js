// Full-screen pixel-art background (drawn first in every world): 3-stop gradient,
// SilverWolf-style horizontal bands, twinkling pixel stars, sun-burst rays, hazard stripes.
import * as THREE from 'three';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`;
const FRAG = /* glsl */`
uniform vec2 uRes; uniform float uTime; uniform int uMode;
uniform vec3 uC0, uC1, uC2; uniform float uMid;
uniform float uStars, uStarBright, uBands, uBandCount, uPix; uniform vec2 uOffset;
uniform vec2 uCenter; uniform float uRays, uRayRot; uniform vec3 uRayA, uRayB; uniform float uBright; uniform float uVignette;
uniform vec3 uFlashCol; uniform float uFlash;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
vec2 hash2(vec2 p){ return vec2(hash(p), hash(p+19.19)); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
uniform float uNeb; uniform vec3 uNebA, uNebB;
float starLayer(vec2 sp, float blk, float cellN, float dens, float t, float seed){
  vec2 b = floor(sp / blk);
  vec2 cell = floor(b / cellN);
  float h = hash(cell + seed);
  if (h < 1.0 - dens) return 0.0;
  vec2 c = cell * cellN + floor(hash2(cell + seed*3.1) * (cellN - 2.0)) + 1.0;
  vec2 d = abs(b - c);
  float tw = 0.5 + 0.5 * sin(t * (1.5 + 3.0*hash(cell+7.0)) + h * 40.0);
  if (d.x < 0.5 && d.y < 0.5) return 0.65 + 0.6 * tw;
  if (d.x + d.y < 1.5 && tw > 0.55 && h > 1.0 - dens*0.6) return 0.6 * tw;
  return 0.0;
}
void main(){
  vec2 px = vUv * uRes;
  vec2 q = (floor(px / uPix) + 0.5) * uPix;
  vec2 uv = q / uRes;
  vec3 col = uv.y > uMid ? mix(uC1, uC0, (uv.y - uMid) / (1.0 - uMid)) : mix(uC2, uC1, uv.y / uMid);
  float band = floor((q.y + uOffset.y * 0.15) / (uRes.y / uBandCount));
  col *= 1.0 - uBands * mod(band, 2.0);
  if (uMode == 1) {
    vec2 d = (uv - uCenter) * vec2(uRes.x / uRes.y, 1.0);
    float a = atan(d.y, d.x) + uRayRot;
    float r = step(0.5, fract(a / 6.28318 * uRays));
    col = mix(uRayA, uRayB, r) * (1.0 - 0.45 * smoothstep(0.15, 1.1, length(d)));
  } else if (uMode == 3) {
    // pixel nebula: two warped fbm layers tinted with uNebA / uNebB, drifting with the camera
    vec2 p = uv * vec2(uRes.x / uRes.y, 1.0) * 2.4 + uOffset * 0.0006;
    float n1 = fbm(p + vec2(uTime * 0.03, 0.0));
    float n2 = fbm(p * 1.8 + n1 * 1.6 + 5.2 - vec2(0.0, uTime * 0.02));
    vec3 neb = mix(uNebA, uNebB, smoothstep(0.35, 0.75, n2));
    float m = smoothstep(0.42, 0.9, n1 * 0.6 + n2 * 0.6);
    col = col + neb * m * uNeb;
  } else if (uMode == 2) {
    float s = step(0.5, fract((q.x + q.y * 0.9 + uTime * 160.0) / 110.0));
    col = mix(col, uRayA, s * 0.55);
  }
  vec2 sp = px + uOffset;
  float st = starLayer(sp, 6.0, 12.0, uStars, uTime, 1.0) + starLayer(sp * 0.7 + 333.0, 4.0, 14.0, uStars * 0.8, uTime * 1.3, 9.0) * 0.7;
  col += vec3(1.0, 0.95, 0.9) * st * uStarBright;
  vec2 vv = vUv - 0.5; col *= 1.0 - uVignette * dot(vv, vv) * 2.2;
  col = mix(col, uFlashCol, uFlash);
  gl_FragColor = vec4(col * uBright, 1.0);
}`;

export class PixelBG {
  constructor(o = {}) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, depthWrite: false, depthTest: false,
      uniforms: {
        uRes: { value: new THREE.Vector2(1080, 1920) }, uTime: { value: 0 }, uMode: { value: o.mode ?? 0 },
        uC0: { value: new THREE.Color(o.top || '#1a0b3a') }, uC1: { value: new THREE.Color(o.mid || '#3b0f5c') }, uC2: { value: new THREE.Color(o.bottom || '#6b1d6b') },
        uMid: { value: o.midPos ?? 0.5 },
        uStars: { value: o.stars ?? 0.35 }, uStarBright: { value: o.starBright ?? 1.2 }, uBands: { value: o.bands ?? 0.07 }, uBandCount: { value: o.bandCount ?? 9 },
        uPix: { value: o.pix ?? 6 }, uOffset: { value: new THREE.Vector2() },
        uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uRays: { value: o.rays ?? 14 }, uRayRot: { value: 0 },
        uRayA: { value: new THREE.Color(o.rayA || '#ffd23f') }, uRayB: { value: new THREE.Color(o.rayB || '#ff8a1f') },
        uBright: { value: 1 }, uVignette: { value: o.vignette ?? 0.35 },
        uFlashCol: { value: new THREE.Color('#ffffff') }, uFlash: { value: 0 },
        uNeb: { value: o.neb ?? 0.9 }, uNebA: { value: new THREE.Color(o.nebA || '#7c3aed') }, uNebB: { value: new THREE.Color(o.nebB || '#ff5fd0') },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
  }
  get u() { return this.mat.uniforms; }
  // parallax from camera orientation: stars drift when the camera turns
  follow(camera, t, k = 900) {
    const e = camera.rotation;
    this.u.uOffset.value.set(-e.y * k - camera.position.x * 6, e.x * k + camera.position.y * 6);
    this.u.uTime.value = t;
  }
}
