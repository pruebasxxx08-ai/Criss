// Domain expansion kit: the ink sphere that swallows the world (seen from outside it is a black ball
// with a burning rim, from inside it is the domain's sky), magic circles that draw themselves,
// and a celestial sphere (zodiac ring + meridians) for a starry domain.
import * as THREE from 'three';
import { LineField, GlowField, circleSegs, starPolySegs } from './glow.js';
import { rng } from '../util.js';

const SPH_VERT = /* glsl */`
varying vec3 vN; varying vec3 vV; varying vec3 vO;
void main(){
  vO = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const SPH_FRAG = /* glsl */`
uniform float uTime, uGrid, uRimPow, uRimAmt, uNoise; uniform vec3 uRim, uInner, uGridCol;
varying vec3 vN; varying vec3 vV; varying vec3 vO;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec3 n = normalize(vN), v = normalize(vV);
  float fr = pow(1.0 - abs(dot(n, v)), uRimPow);
  vec3 p = normalize(vO);
  float lat = asin(clamp(p.y, -1.0, 1.0)), lon = atan(p.z, p.x);
  float g1 = smoothstep(0.985, 1.0, abs(cos(lat * 9.0)));
  float g2 = smoothstep(0.985, 1.0, abs(cos(lon * 9.0 + uTime * 0.3)));
  float sw = n3(p * 3.0 + vec3(0.0, uTime * 0.4, 0.0)) * 0.6 + n3(p * 7.0 - uTime * 0.3) * 0.4;
  vec3 c = uInner * (0.55 + uNoise * sw) + uGridCol * (g1 + g2) * uGrid + uRim * fr * uRimAmt;
  gl_FragColor = vec4(c, 1.0);
}`;

export class DomainSphere {
  constructor(o = {}) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: SPH_VERT, fragmentShader: SPH_FRAG, side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 }, uGrid: { value: o.grid ?? 0.35 }, uRimPow: { value: o.rimPow ?? 2.6 }, uRimAmt: { value: o.rimAmt ?? 3.2 }, uNoise: { value: o.noise ?? 0.8 },
        uRim: { value: new THREE.Color(o.rim || '#ff5fd0') }, uInner: { value: new THREE.Color(o.inner || '#05010d') }, uGridCol: { value: new THREE.Color(o.gridCol || '#7c3aed') },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), this.mat);
    this.mesh.frustumCulled = false;
  }
  get u() { return this.mat.uniforms; }
}

/**
 * Magic circle in the XY plane: rings, ticks, a star polygon and a ring of rune-stars.
 * o: {r, t0, dur, color, color2, n (star points), m (skip), runes}
 */
export function magicCircle(o = {}) {
  const r = o.r ?? 10, t0 = o.t0 ?? 0, dur = o.dur ?? 1.0, c = o.color || '#ffd23f', c2 = o.color2 || '#ff5fd0';
  const segs = [];
  segs.push(...circleSegs(r, 72, { c, k: 1.2, t0, dur: dur * 0.5, w: 1.1 }));
  segs.push(...circleSegs(r * 0.86, 72, { c: c2, k: 1.0, t0: t0 + dur * 0.1, dur: dur * 0.5, a0: Math.PI }));
  segs.push(...circleSegs(r * 0.5, 48, { c, k: 1.0, t0: t0 + dur * 0.35, dur: dur * 0.4 }));
  segs.push(...starPolySegs(r * 0.86, o.n ?? 5, o.m ?? 2, { c: c2, k: 1.3, t0: t0 + dur * 0.45, dur: dur * 0.5, w: 1.2 }));
  segs.push(...starPolySegs(r * 0.5, 6, 2, { c, k: 1.0, t0: t0 + dur * 0.6, dur: dur * 0.35 }));
  const ticks = o.ticks ?? 36;
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * Math.PI * 2, l = i % 3 === 0 ? 1.3 : 0.6;
    segs.push({ a: [Math.cos(a) * r, Math.sin(a) * r, 0], b: [Math.cos(a) * (r + l), Math.sin(a) * (r + l), 0], c, k: 1, t0: t0 + dur * (0.2 + 0.5 * i / ticks), d: 0.08, w: 0.8 });
  }
  const lines = new LineField(segs, { width: o.width ?? 0.16 });
  const pts = [];
  const nr = o.runes ?? 12;
  for (let i = 0; i < nr; i++) { const a = (i / nr) * Math.PI * 2; pts.push({ p: [Math.cos(a) * r * 0.93, Math.sin(a) * r * 0.93, 0], c: i % 2 ? c : c2, s: 26, t0: t0 + dur * (0.3 + 0.6 * i / nr), spike: 1, k: 1.8 }); }
  for (let i = 0; i < (o.n ?? 5); i++) { const a = Math.PI / 2 + (i / (o.n ?? 5)) * Math.PI * 2; pts.push({ p: [Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, 0], c: '#ffffff', s: 40, t0: t0 + dur * 0.5 + i * 0.03, spike: 1, k: 2 }); }
  const stars = new GlowField(pts, { scale: 40, pop: 2.5 });
  const group = new THREE.Group(); group.add(lines.mesh, stars.mesh);
  return { group, lines, stars, meshes: [lines.mesh, stars.mesh] };
}

/** celestial sphere: meridians + equator + a tilted zodiac band, drawn as glowing lines */
export function celestialSphere(o = {}) {
  const R = o.r ?? 60, t0 = o.t0 ?? 0, dur = o.dur ?? 1.2, c = o.color || '#a78bfa', c2 = o.color2 || '#ffd23f';
  const segs = [];
  const M = o.meridians ?? 8;
  for (let m = 0; m < M; m++) {
    const lon = (m / M) * Math.PI;
    const n = 48;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
      const P = (q) => [Math.cos(q) * Math.cos(lon) * R, Math.sin(q) * R, Math.cos(q) * Math.sin(lon) * R];
      segs.push({ a: P(a), b: P(b), c, k: 0.6, t0: t0 + dur * (m / M) * 0.6 + dur * 0.4 * (i / n), d: dur * 0.4 / n + 0.001, w: 0.8 });
    }
  }
  for (const lat of [-0.5, 0, 0.5]) segs.push(...circleSegs(R * Math.cos(lat), 64, { plane: 'xz', z: R * Math.sin(lat), c, k: 0.6, t0, dur, w: 0.8 }).map((s) => ({ ...s, a: [s.a[0], R * Math.sin(lat), s.a[2]], b: [s.b[0], R * Math.sin(lat), s.b[2]] })));
  // zodiac band (tilted ring with 12 star markers)
  const tilt = o.tilt ?? 0.41;
  const zr = R * 0.98;
  const zod = [];
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2, b = ((i + 1) / 96) * Math.PI * 2;
    const P = (q) => { const x = Math.cos(q) * zr, z = Math.sin(q) * zr; return [x, z * Math.sin(tilt), z * Math.cos(tilt)]; };
    zod.push({ a: P(a), b: P(b), c: c2, k: 1.2, t0: t0 + dur * 0.3 + dur * 0.6 * (i / 96), d: dur * 0.6 / 96 + 0.001, w: 1.6 });
  }
  const lines = new LineField([...segs, ...zod], { width: o.width ?? 0.35 });
  const R2 = rng(o.seed ?? 3);
  const pts = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const x = Math.cos(a) * zr, z = Math.sin(a) * zr; pts.push({ p: [x, z * Math.sin(tilt), z * Math.cos(tilt)], c: c2, s: 260, t0: t0 + dur * (0.3 + 0.6 * i / 12), spike: 1, k: 2 }); }
  for (let i = 0; i < (o.stars ?? 500); i++) {
    const u = R2() * 2 - 1, a = R2() * Math.PI * 2, q = Math.sqrt(1 - u * u), rr = R * (0.92 + R2() * 0.05);
    pts.push({ p: [q * Math.cos(a) * rr, u * rr, q * Math.sin(a) * rr], c: ['#ffffff', '#ffd6f5', '#c4b5fd', '#9fe8ff'][i % 4], s: 60 + R2() * 140, t0: t0 + R2() * dur, spike: R2() < 0.15 ? 1 : 0.2, k: 0.8 + R2() * 1.2 });
  }
  const stars = new GlowField(pts, { scale: 40, pop: 2 });
  const group = new THREE.Group(); group.add(lines.mesh, stars.mesh);
  return { group, lines, stars, meshes: [lines.mesh, stars.mesh] };
}
