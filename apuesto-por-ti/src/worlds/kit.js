// Shared builders for the casino / starry worlds: casino hall, chip rain, star sky, comets, lightning,
// type-on titles. Everything is a pure function of t (no state carried between frames).
import * as THREE from 'three';
import { col, voxelMesh } from '../voxel.js';
import { rng, clamp, lerp, easeOutBack, easeOutCubic, easeInCubic } from '../util.js';
import { chipMesh } from '../magia/casino.js';
import { GlowField, LineField } from '../magia/glow.js';

/** letters of a voxel text mesh appear left to right (like typing) */
export function typeOn(m, t, t0, dur = 0.35, out = 1e9) {
  m.visible = t >= t0 && t < out + 0.3;
  m.traverse((c) => {
    const u = c.material && c.material.uniforms;
    if (!u || !u.uAssemble) return;
    u.uTime.value = t; u.uScatter.value = 0; u.uStagger.value = 12; u.uStagRand.value = 0;
    u.uAssemble.value = clamp((t - t0) / dur);
    u.uExplode.value = t > out ? clamp((t - out) / 0.3) * 1.2 : 0;
  });
}

/** pop-in scale helper: 0 before t0, overshoot, then 1 (optionally shrink after t1) */
export function popS(t, t0, dur = 0.3, t1 = 1e9, s = 2.4) {
  if (t < t0) return 0;
  let k = easeOutBack(clamp((t - t0) / dur), s);
  if (t > t1) k *= 1 - easeInCubic(clamp((t - t1) / 0.25));
  return Math.max(1e-4, k);
}

/** casino hall: patterned carpet, two rows of slot cabinets facing the aisle, chandeliers */
export function casinoHall(w, o = {}) {
  const R = rng(o.seed ?? 5);
  const fy = o.floorY ?? -16;
  const carpetA = col(o.carpetA || '#2a0730'), carpetB = col(o.carpetB || '#3b0a3f');
  const dots = (o.dots || ['#ffc21f', '#ff2e6e', '#2bff88']).map(col);
  const v = [];
  for (let x = -64; x < 64; x += 4) for (let z = -200; z < 40; z += 4) {
    const k = ((x / 4) + (z / 4)) & 1;
    v.push({ x: x + 2, y: fy, z: z + 2, sx: 4, sy: 0.6, sz: 4, c: k ? carpetB : carpetA, g: 0.02 });
    if (R() < 0.3) v.push({ x: x + 2, y: fy + 0.35, z: z + 2, sx: 1, sy: 0.2, sz: 1, c: dots[Math.floor(R() * dots.length)], g: 0.35 });
  }
  const bodyC = (o.body || ['#1a0b2e', '#2a0a24', '#0b1a2e']).map(col);
  const topC = (o.tops || ['#ffc21f', '#2bff88', '#ff5fd0', '#38e8ff', '#ff3355']).map(col);
  const symC = ['#ff2e4c', '#ffc21f', '#2bff88', '#ff5fd0', '#38e8ff'].map(col);
  const gap = o.aisle ?? 15, n = o.cabinets ?? 11, step = o.step ?? 13;
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const x = side * (gap + 3), z = (o.z0 ?? 26) - i * step;
    const bc = bodyC[(i + (side > 0 ? 1 : 0)) % bodyC.length];
    v.push({ x, y: fy + 5.6, z, sx: 6, sy: 10.4, sz: 5.4, c: bc, g: 0.02 });
    v.push({ x, y: fy + 11.8, z, sx: 6.2, sy: 2, sz: 5.6, c: topC[(i * 2 + (side > 0 ? 1 : 0)) % topC.length], g: 0.9 });
    const fx = x - side * 3.05; // front face looks into the aisle
    v.push({ x: fx, y: fy + 7.4, z, sx: 0.3, sy: 3.6, sz: 4.6, c: col('#05010d'), g: 0 });
    for (let s = 0; s < 3; s++) v.push({ x: fx - side * 0.1, y: fy + 7.4, z: z - 1.4 + s * 1.4, sx: 0.25, sy: 1.5, sz: 1.1, c: symC[Math.floor(R() * symC.length)], g: 1.1 });
    v.push({ x: fx - side * 0.2, y: fy + 4.4, z, sx: 0.8, sy: 0.6, sz: 3.6, c: col('#ffc21f'), g: 0.4 });
    v.push({ x: fx, y: fy + 1.0, z, sx: 0.4, sy: 1.2, sz: 5.4, c: col('#ff2e6e'), g: 0.5 });
  }
  const mesh = voxelMesh(v, { seed: o.seed ?? 5, edge: 0.3 });
  w.add(mesh);
  // chandeliers: clusters of sparkling lights hanging over the aisle
  const pts = [];
  for (let i = 0; i < (o.lamps ?? 7); i++) {
    const z = 10 - i * 26, y = fy + 34;
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2, r = 2.2 + (k % 3) * 1.1;
      pts.push({ p: [Math.cos(a) * r, y - (k % 3) * 1.3, z + Math.sin(a) * r], c: k % 4 ? '#fff3c4' : '#ffd23f', s: 26 + R() * 18, spike: k % 5 ? 0.3 : 1, k: 1.3 });
    }
  }
  const lamps = new GlowField(pts, { scale: 40, twinkle: 0.5, pop: 0 });
  w.light(lamps);
  return { mesh, lamps };
}

/** chips (and coins) falling and tumbling through the scene */
export function chipRain(w, o = {}) {
  const R = rng(o.seed ?? 9);
  const cols = o.colors || ['#2bff88', '#ffc21f', '#ff2e4c', '#7c3aed', '#ffffff', '#ff5fd0'];
  const chips = [];
  for (let i = 0; i < (o.n ?? 12); i++) {
    const c = cols[i % cols.length];
    const m = chipMesh(c, { r: 6, stripe: c === '#ffffff' ? '#ff2e4c' : '#ffffff', dark: '#1b1033', seed: (o.seed ?? 9) * 31 + i });
    m.scale.setScalar((o.size ?? 0.35) * (0.7 + R() * 0.6));
    w.add(m);
    chips.push({ m, x: (o.x ?? 0) + (R() - 0.5) * (o.w ?? 50), z: (o.z ?? -20) - R() * (o.d ?? 30), y0: R(), sp: (o.speed ?? 14) * (0.7 + R() * 0.6), rx: R() * 6, ry: R() * 6, vr: 2 + R() * 4 });
  }
  const H = o.h ?? 70, yc = o.y ?? 0, t0 = o.t0 ?? -1e9;
  w.every((t) => {
    for (const c of chips) {
      c.m.visible = t >= t0;
      const y = yc + H / 2 - ((c.y0 * H + Math.max(0, t - Math.max(t0, 0)) * c.sp) % H);
      c.m.position.set(c.x + Math.sin(t + c.rx) * 1.5, y, c.z);
      c.m.rotation.set(c.rx + t * c.vr, c.ry + t * c.vr * 0.7, 0);
    }
  });
  return chips;
}

/** sphere/shell of twinkling stars (additive points) */
export function starSky(w, o = {}) {
  const R = rng(o.seed ?? 17);
  const pts = [];
  const n = o.n ?? 400, rad = o.r ?? 150;
  const pal = o.colors || ['#ffffff', '#ffd6f5', '#c4b5fd', '#9fe8ff', '#fff3b0'];
  for (let i = 0; i < n; i++) {
    let p;
    if (o.box) { const [bw, bh, bd] = o.box; p = [(R() - 0.5) * bw + (o.cx ?? 0), (R() - 0.5) * bh + (o.cy ?? 0), -R() * bd + (o.cz ?? 0)]; }
    else {
      const u = R() * 2 - 1, a = R() * Math.PI * 2, q = Math.sqrt(1 - u * u), r = rad * (0.65 + 0.35 * R());
      p = [q * Math.cos(a) * r + (o.cx ?? 0), u * r + (o.cy ?? 0), q * Math.sin(a) * r + (o.cz ?? 0)];
    }
    pts.push({ p, c: pal[i % pal.length], s: (o.size ?? 90) * (0.35 + R() * R() * 1.7), t0: (o.t0 ?? -100) + (o.dur ?? 0) * R(), spike: R() < (o.spikes ?? 0.12) ? 1 : 0.12, k: (o.k ?? 1) * (0.6 + R()) });
  }
  const f = new GlowField(pts, { scale: 40, twinkle: o.twinkle ?? 0.45, pop: o.pop ?? 1.2 });
  w.light(f);
  return f;
}

/** shooting stars: [{t0, from:[x,y,z], dir:[x,y,z], speed, len, c}] */
export class Comets {
  constructor(w, list, o = {}) {
    this.list = list;
    this.lines = new LineField(list.map((c) => ({ a: c.from, b: c.from, c: c.c || '#ffffff', w: c.w ?? 1, k: 1.4, t0: -100, d: 0.001 })), { width: o.width ?? 0.35 });
    this.heads = new GlowField(list.map((c) => ({ p: c.from, c: c.c || '#ffffff', s: c.s ?? 60, spike: 1, k: 2 })), { scale: 40, pop: 0, twinkle: 0 });
    w.light(this.lines); w.light(this.heads);
  }
  update(t) {
    this.list.forEach((c, i) => {
      const dt = t - c.t0, on = dt >= 0 && dt < (c.life ?? 1.2);
      const d = new THREE.Vector3(...c.dir).normalize();
      const head = new THREE.Vector3(...c.from).addScaledVector(d, Math.max(0, dt) * (c.speed ?? 60));
      const tail = head.clone().addScaledVector(d, -(c.len ?? 14) * clamp(dt / 0.15));
      if (!on) { head.set(0, -9999, 0); tail.copy(head); }
      this.lines.setSeg(i, tail.toArray(), head.toArray());
      this.heads.setPos(i, head.x, head.y, head.z);
    });
    this.lines.done(); this.heads.done('pos');
  }
}

/** flickering lightning bolts between pairs of points (re-rolled 18 times a second) */
export class Lightning {
  constructor(w, o = {}) {
    this.bolts = o.bolts ?? 3; this.n = o.n ?? 10; this.seed = o.seed ?? 3;
    const segs = [];
    for (let i = 0; i < this.bolts * this.n * 2; i++) segs.push({ a: [0, -9999, 0], b: [0, -9999, 0], c: o.color || '#bfe9ff', w: i % 2 ? 0.45 : 1, k: o.k ?? 1.6, t0: -100, d: 0.001 });
    this.f = new LineField(segs, { width: o.width ?? 0.35 });
    w.light(this.f, o.parent);
  }
  /** pairs: [[a,b], ...] Vector3 endpoints; amp: jaggedness; on: 0..1 visibility */
  update(t, pairs, amp = 2, on = 1) {
    const tick = Math.floor(t * 18);
    let k = 0;
    for (let b = 0; b < this.bolts; b++) {
      const pr = pairs[b % pairs.length];
      const R = rng(this.seed * 977 + tick * 31 + b * 7);
      const vis = on > 0 && R() < 0.85;
      const A = pr[0], B = pr[1];
      const dir = B.clone().sub(A), side = new THREE.Vector3(-dir.y, dir.x, 0).normalize();
      let prev = A.clone();
      for (let i = 1; i <= this.n; i++) {
        const f = i / this.n;
        const p = A.clone().lerp(B, f);
        if (i < this.n) p.addScaledVector(side, (R() - 0.5) * amp * 2).add(new THREE.Vector3(0, 0, (R() - 0.5) * amp));
        const fork = prev.clone().lerp(p, 0.5).addScaledVector(side, (R() - 0.5) * amp * 3);
        if (vis) { this.f.setSeg(k, prev.toArray(), p.toArray()); this.f.setSeg(k + 1, prev.toArray(), fork.toArray()); }
        else { this.f.setSeg(k, [0, -9999, 0], [0, -9999, 0]); this.f.setSeg(k + 1, [0, -9999, 0], [0, -9999, 0]); }
        k += 2; prev = p;
      }
    }
    this.f.u.uFade.value = on;
    this.f.done();
  }
}

/** voxel equalizer: bars that jump with the music envelope + beats */
export class Equalizer {
  constructor(w, o = {}) {
    this.n = o.n ?? 16; this.w = o.width ?? 40; this.h = o.height ?? 10;
    const cols = o.colors || ['#ff5fd0', '#b794ff', '#38e8ff', '#2bff88', '#ffc21f'];
    this.cells = [];
    const v = [];
    const rows = o.rows ?? 10;
    for (let i = 0; i < this.n; i++) for (let r = 0; r < rows; r++) {
      v.push({ x: (i - (this.n - 1) / 2) * (this.w / this.n), y: r * (this.h / rows), z: 0, sx: (this.w / this.n) * 0.78, sy: (this.h / rows) * 0.72, sz: 0.8, c: col(cols[Math.floor(r / rows * cols.length)]), g: 0.9 });
      this.cells.push([i, r]);
    }
    this.rows = rows;
    this.mesh = voxelMesh(v, { seed: o.seed ?? 77 });
    if (o.pos) this.mesh.position.set(...o.pos);
    w.add(this.mesh);
    this.base = v.map((q) => [q.x, q.y, q.sx, q.sy]);
    this.d = new THREE.Object3D();
  }
  update(t, beat) {
    const env = beat.env(t), bp = beat.pulse(t, 6);
    for (let i = 0; i < this.n; i++) {
      const lv = clamp(0.25 + 0.55 * env * (0.6 + 0.4 * Math.sin(t * (3 + i * 0.7) + i * 1.7)) + 0.35 * bp * Math.abs(Math.sin(i * 2.3 + Math.floor(t * 4))));
      for (let r = 0; r < this.rows; r++) {
        const idx = i * this.rows + r;
        const [x, y, sx, sy] = this.base[idx];
        const on = r / this.rows < lv;
        this.d.position.set(x, y, 0); this.d.scale.set(on ? sx : 1e-4, on ? sy : 1e-4, 0.8); this.d.updateMatrix();
        this.mesh.setMatrixAt(idx, this.d.matrix);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** a vertical slab of colour with noise speckles (felt tables, walls) */
export function slab(w, o = {}) {
  const R = rng(o.seed ?? 41);
  const v = [{ x: 0, y: 0, z: 0, sx: o.w ?? 40, sy: o.h ?? 20, sz: o.d ?? 1, c: col(o.c || '#0b3d22'), g: o.g ?? 0.02 }];
  for (let i = 0; i < (o.specks ?? 120); i++) v.push({ x: (R() - 0.5) * (o.w ?? 40) * 0.96, y: (R() - 0.5) * (o.h ?? 20) * 0.96, z: (o.d ?? 1) / 2 + 0.05, sx: 0.4 + R() * 0.8, sy: 0.4 + R() * 0.8, sz: 0.1, c: col((o.specC || ['#0f5132', '#145c33', '#0a3320'])[i % 3]), g: 0.03 });
  const m = voxelMesh(v, { seed: o.seed ?? 41, edge: 0.1 });
  if (o.pos) m.position.set(...o.pos);
  if (o.rot) m.rotation.set(...o.rot);
  w.add(m);
  return m;
}

export const lerp3 = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
export const ease = { o: easeOutCubic, i: easeInCubic };
