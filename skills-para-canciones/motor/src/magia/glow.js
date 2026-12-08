// Additive "light" layers that sit on top of the voxel worlds:
//   GlowField  -> soft star points with 4-point spikes, twinkle and a flash when they appear
//   LineField  -> glowing lines (constellation strokes, beams, magic circles) that draw themselves
// Both are pure functions of uTime (set by World.update through the anim list) and cost almost nothing.
import * as THREE from 'three';

const PT_VERT = /* glsl */`
attribute vec3 aCol; attribute vec4 aP; attribute float aEnd;
uniform float uTime, uScale, uFade, uTwinkle, uPop;
varying vec3 vC; varying float vA; varying float vSpike;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float age = uTime - aP.y;
  float on = step(0.0, age) * (1.0 - step(0.0, uTime - aEnd));
  float pop = 1.0 + uPop * exp(-max(age, 0.0) * 7.0);
  float tw = 1.0 - uTwinkle + uTwinkle * (0.55 + 0.45 * sin(uTime * (2.0 + aP.z * 4.0) + aP.z * 41.0));
  vA = on * tw * uFade * clamp(age * 12.0, 0.0, 1.0);
  vC = aCol; vSpike = aP.w;
  gl_PointSize = clamp(aP.x * pop * uScale / max(-mv.z, 0.5), 0.0, 900.0);
  gl_Position = projectionMatrix * mv;
}`;
const PT_FRAG = /* glsl */`
varying vec3 vC; varying float vA; varying float vSpike;
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  float core = exp(-r2 * 26.0) * 1.6;
  float halo = exp(-r2 * 4.0) * 0.28;
  float sp = (exp(-abs(p.x) * 30.0) * exp(-abs(p.y) * 2.6) + exp(-abs(p.y) * 30.0) * exp(-abs(p.x) * 2.6)) * vSpike;
  float a = (core + halo + sp) * vA * (1.0 - smoothstep(0.8, 1.0, sqrt(r2)));
  if (a < 0.003) discard;
  gl_FragColor = vec4(vC * a, 1.0);
}`;

/** points: [{p:[x,y,z], c:'#hex'|Color, s:size, t0, t1, spike:0..1, ph}] */
export class GlowField {
  constructor(points, o = {}) {
    const n = Math.max(1, points.length);
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.p4 = new Float32Array(n * 4); this.end = new Float32Array(n);
    const c = new THREE.Color();
    points.forEach((q, i) => {
      this.pos.set(q.p, i * 3);
      c.set(q.c || '#ffffff'); const k = q.k ?? 1;
      this.col.set([c.r * k, c.g * k, c.b * k], i * 3);
      this.p4.set([q.s ?? 30, q.t0 ?? -100, q.ph ?? (i * 0.6180339) % 1, q.spike ?? 0.6], i * 4);
      this.end[i] = q.t1 ?? 1e9;
    });
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('aP', new THREE.BufferAttribute(this.p4, 4));
    g.setAttribute('aEnd', new THREE.BufferAttribute(this.end, 1));
    g.setDrawRange(0, points.length);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: PT_VERT, fragmentShader: PT_FRAG, transparent: true, depthWrite: false, depthTest: o.depthTest ?? true,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uScale: { value: o.scale ?? 40 }, uFade: { value: 1 }, uTwinkle: { value: o.twinkle ?? 0.35 }, uPop: { value: o.pop ?? 1.6 } },
    });
    this.mesh = new THREE.Points(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = o.renderOrder ?? 10;
    this.n = points.length;
  }
  get u() { return this.mat.uniforms; }
  /** move point i (call done() after a batch) */
  setPos(i, x, y, z) { this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; }
  setSize(i, s) { this.p4[i * 4] = s; }
  setColor(i, r, g, b) { this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b; }
  done(what = 'pos') {
    const a = this.mesh.geometry.attributes;
    if (what.includes('pos')) a.position.needsUpdate = true;
    if (what.includes('size')) a.aP.needsUpdate = true;
    if (what.includes('col')) a.aCol.needsUpdate = true;
  }
}

const LN_VERT = /* glsl */`
attribute vec3 aA, aB, aCol; attribute vec4 aL;
uniform float uTime, uWidth, uFade;
varying vec2 vUv; varying vec3 vC; varying float vA; varying float vTip;
void main(){
  float prog = clamp((uTime - aL.y) / max(aL.z, 1e-3), 0.0, 1.0);
  float gone = 1.0 - clamp((uTime - aL.w) / 0.25, 0.0, 1.0);
  vec4 wa = modelMatrix * vec4(aA, 1.0);
  vec4 wb = modelMatrix * vec4(mix(aA, aB, prog), 1.0);
  vec3 va = (viewMatrix * wa).xyz, vb = (viewMatrix * wb).xyz;
  vec3 p = mix(va, vb, position.x);
  vec3 seg = vb - va;
  vec3 side = normalize(cross(seg + vec3(1e-5, 0.0, 0.0), p));
  float w = aL.x * uWidth * (0.6 + 0.4 * gone);
  p += side * position.y * w;
  vUv = position.xy; vC = aCol; vA = step(0.0001, prog) * gone * uFade;
  vTip = position.x * (1.0 - step(0.999, prog));
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;
const LN_FRAG = /* glsl */`
varying vec2 vUv; varying vec3 vC; varying float vA; varying float vTip;
void main(){
  float y = vUv.y * 2.0;
  float core = exp(-y * y * 30.0) * 1.4 + exp(-y * y * 4.0) * 0.35;
  float tip = exp(-pow((1.0 - vUv.x) * 9.0, 2.0)) * vTip * 2.5;
  float a = (core * (1.0 + tip)) * vA;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vC * a, 1.0);
}`;

/** segments: [{a:[x,y,z], b:[x,y,z], c, w(width mult), t0 (start drawing), d (draw duration), t1 (vanish)}] */
export class LineField {
  constructor(segs, o = {}) {
    const n = Math.max(1, segs.length);
    const base = new THREE.PlaneGeometry(1, 1, 1, 1);
    base.translate(0.5, 0, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.setAttribute('position', base.attributes.position);
    this.A = new Float32Array(n * 3); this.B = new Float32Array(n * 3); this.C = new Float32Array(n * 3); this.L = new Float32Array(n * 4);
    const c = new THREE.Color();
    segs.forEach((s, i) => {
      this.A.set(s.a, i * 3); this.B.set(s.b, i * 3);
      c.set(s.c || '#ffffff'); const k = s.k ?? 1; this.C.set([c.r * k, c.g * k, c.b * k], i * 3);
      this.L.set([s.w ?? 1, s.t0 ?? -100, s.d ?? 0.3, s.t1 ?? 1e9], i * 4);
    });
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(this.A, 3));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(this.B, 3));
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(this.C, 3));
    g.setAttribute('aL', new THREE.InstancedBufferAttribute(this.L, 4));
    g.instanceCount = segs.length;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: LN_VERT, fragmentShader: LN_FRAG, transparent: true, depthWrite: false, depthTest: o.depthTest ?? true,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uWidth: { value: o.width ?? 0.12 }, uFade: { value: 1 } },
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = o.renderOrder ?? 9;
    this.n = segs.length;
  }
  get u() { return this.mat.uniforms; }
  setSeg(i, a, b) { this.A.set(a, i * 3); this.B.set(b, i * 3); }
  done() { const at = this.mesh.geometry.attributes; at.aA.needsUpdate = true; at.aB.needsUpdate = true; }
}

/** helpers to build segment lists */
export function circleSegs(r, n, o = {}) {
  const out = [];
  const z = o.z ?? 0, a0 = o.a0 ?? 0, arc = o.arc ?? Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * arc, b = a0 + ((i + 1) / n) * arc;
    const p = o.plane === 'xz' ? (ang) => [Math.cos(ang) * r, z, Math.sin(ang) * r] : (ang) => [Math.cos(ang) * r, Math.sin(ang) * r, z];
    out.push({ a: p(a), b: p(b), c: o.c, w: o.w, k: o.k, t0: (o.t0 ?? 0) + (o.dur ?? 0) * (i / n), d: (o.dur ?? 0) / n + 0.001, t1: o.t1 });
  }
  return out;
}

/** star polygon {n/m} (pentagram = 5/2, heptagram = 7/3) */
export function starPolySegs(r, n, m, o = {}) {
  const out = []; const z = o.z ?? 0, rot = o.rot ?? Math.PI / 2;
  const P = (k) => { const a = rot + (k / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z]; };
  for (let i = 0; i < n; i++) out.push({ a: P(i * m), b: P((i + 1) * m), c: o.c, w: o.w, k: o.k, t0: (o.t0 ?? 0) + (o.dur ?? 0) * (i / n), d: (o.dur ?? 0) / n + 0.001, t1: o.t1 });
  return out;
}
