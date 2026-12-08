import * as THREE from 'three';
import { PixelBG } from '../bg.js';
import { LyricBlock, easeOutBounce } from '../text.js';
import { spriteMesh, textMesh, voxelMesh, col } from '../voxel.js';
import { W, H } from '../fx.js';
import { clamp, lerp, fbm1, hash1, easeInOutCubic, easeOutCubic, easeInCubic, easeOutExpo, easeInExpo, easeOutBack, easeInOutSine } from '../util.js';

export const EASE = {
  io: easeInOutCubic, o: easeOutCubic, i: easeInCubic, l: (x) => clamp(x), x: easeOutExpo, ix: easeInExpo,
  b: (x) => easeOutBack(x, 1.4), s: easeInOutSine,
  // fast in-out (snappy camera "cuts" between lyric clusters)
  q: (x) => { x = clamp(x); return x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2; },
};

export class World {
  constructor(ctx, o = {}) {
    this.ctx = ctx; this.tl = ctx.tl; this.beat = ctx.beat;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(o.fov ?? 50, W / H, 0.1, 3000);
    this.bg = new PixelBG(o.bg || {});
    this.scene.add(this.bg.mesh);
    this.blocks = [];
    this.props = [];
    this.fog = o.fog || null; // [color, near, far]
    this.anim = []; // meshes with voxel materials to keep fog/time in sync
    this.updaters = [];
  }
  lyrics(rows, o = {}) {
    const b = new LyricBlock(this.tl, rows, o);
    this.scene.add(b.group);
    if (o.pos) b.group.position.set(...o.pos);
    if (o.rot) b.group.rotation.set(...o.rot);
    b.group.updateMatrixWorld(true);
    this.blocks.push(b);
    if (this.fog) b.setFog(...this.fog);
    return b;
  }
  /**
   * Stacked kinetic-type rows from one sung line: specs [{words:[...], size, style, key, anim, depth}].
   * Each row is shrunk to fit o.maxW (font: 8 voxels per char) and rows are placed top-down.
   */
  stack(line, specs, o = {}) {
    const maxW = o.maxW ?? 15.5, gapY = o.gapY ?? 0.85;
    let y = 0;
    const rows = specs.map((s) => {
      const n = s.words.reduce((a, w) => a + 8 * [...w].length + 1, 0) + 8 * (s.words.length - 1);
      const size = Math.min(s.size, maxW / n);
      const r = {
        line, words: s.words, y, size, style: s.style, keys: Array.isArray(s.key) ? s.key : s.key ? s.words : [], keyStyle: s.keyStyle ?? s.style, keySize: size,
        keyDepth: s.depth ?? 3.6, depth: s.depth ?? 2.6, maxW: maxW + 0.6, anim: s.anim, keyAnim: s.anim, gap: 8, x: s.x ?? 0,
      };
      y -= 8 * size + (s.gapAfter ?? gapY);
      return r;
    });
    return this.lyrics(rows, o);
  }
  sprite(sp, o = {}) {
    const m = spriteMesh(sp, { ...o, scale: undefined }); // object scale, not voxel scale
    if (o.pos) m.position.set(...o.pos);
    if (o.scale) m.scale.setScalar(o.scale);
    if (o.rot) m.rotation.set(...o.rot);
    (o.parent || this.scene).add(m);
    this.fogify(m);
    return m;
  }
  text(str, o = {}) {
    const m = textMesh(str, o);
    if (o.pos) m.position.set(...o.pos);
    if (o.size) m.scale.setScalar(o.size);
    if (o.rot) m.rotation.set(...o.rot);
    (o.parent || this.scene).add(m);
    this.fogify(m);
    return m;
  }
  voxels(vox, o = {}) {
    const m = voxelMesh(vox, o);
    if (o.pos) m.position.set(...o.pos);
    if (o.scale) m.scale.setScalar(o.scale);
    (o.parent || this.scene).add(m);
    this.fogify(m);
    return m;
  }
  add(obj) { this.scene.add(obj); if (obj.isMesh || obj.isInstancedMesh) this.fogify(obj); return obj; }
  fogify(m) {
    if (this.fog && m.material && m.material.uniforms && m.material.uniforms.uFogColor) {
      const u = m.material.uniforms; u.uFogColor.value.set(this.fog[0]); u.uFogNear.value = this.fog[1]; u.uFogFar.value = this.fog[2];
    }
    if (!this.anim.includes(m)) this.anim.push(m);
  }
  look(x, y, z, tx, ty, tz, roll = 0) {
    this.camera.position.set(x, y, z);
    this.camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    this.camera.lookAt(tx, ty, tz);
  }
  /**
   * Keyframed camera. keys: [time, [px,py,pz], [tx,ty,tz], roll, ease]; the move INTO a key uses that key's ease.
   * Adds a little handheld float so the camera never feels static.
   */
  camPath(t, keys, o = {}) {
    let i = 0;
    while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1] || a;
    const span = b[0] - a[0];
    const k = (EASE[b[4] || 'io'] || EASE.io)(span > 0 ? clamp((t - a[0]) / span) : 1);
    const p = [0, 1, 2].map((j) => lerp(a[1][j], b[1][j], k));
    const l = [0, 1, 2].map((j) => lerp(a[2][j], b[2][j], k));
    let r = lerp(a[3] || 0, b[3] || 0, k);
    const hh = o.hand ?? 0.25, sd = o.seed ?? 1;
    p[0] += fbm1(t * 0.9, sd + 11) * hh; p[1] += fbm1(t * 0.8, sd + 12) * hh; p[2] += fbm1(t * 0.6, sd + 15) * hh;
    l[0] += fbm1(t * 0.7, sd + 13) * hh * 0.6; l[1] += fbm1(t * 0.75, sd + 14) * hh * 0.6;
    r += fbm1(t * 0.5, sd + 16) * 0.012 * (o.rollHand ?? 1);
    this.look(...p, ...l, r);
    return { p, l, r, k, i };
  }
  /**
   * camera [position, target] that frames a lyric block at distance d, with the text sitting a bit
   * above the screen centre (TikTok UI covers the bottom). o.x/o.y offset the camera (parallax), o.up moves text.
   */
  frame(b, d, o = {}) {
    const c = b.center();
    // never closer than what keeps the widest row inside ~88% of the 9:16 frame width
    const bw = (b.bbox.maxX - b.bbox.minX) * b.group.scale.x;
    d = Math.max(d, bw / ((o.fill ?? 0.8) * 0.5246));
    const ty = c.y - (o.up ?? 0.07) * d;
    return [[c.x + (o.x ?? 0), ty + (o.y ?? 0), c.z + d], [c.x + (o.tx ?? 0), ty, c.z]];
  }
  /** register an object (mesh or group) with a time-driven entrance + idle life */
  prop(m, o = {}) {
    const p = {
      m, t0: o.t0 ?? -10, t1: o.t1 ?? 1e9, s: o.s ?? m.scale.x, base: m.position.clone(), rot: m.rotation.clone(),
      anim: o.anim ?? 'pop', dur: o.dur ?? 0.32, bob: o.bob ?? 0.25, bobF: o.bobF ?? 2.2, spin: o.spin ?? 0, wob: o.wob ?? 0.06,
      beatAmt: o.beat ?? 0.06, exit: o.exit ?? 'shrink', exitDur: o.exitDur ?? 0.25, ph: hash1(this.props.length * 7.31 + 3) * 6.28,
      from: o.from ? new THREE.Vector3(...o.from) : null, spinY: o.spinY ?? 0, upd: o.update || null,
    };
    if (!m.parent) this.add(m);
    this.props.push(p);
    return p;
  }
  updateProps(t) {
    const bp = this.beat.pulse(t, 9);
    for (const p of this.props) {
      const m = p.m, dt = t - p.t0;
      if (dt < 0 || t > p.t1 + p.exitDur + 0.6) { m.visible = false; continue; }
      m.visible = true;
      let sc = 1, dx = 0, dy = 0, dz = 0, rz = 0, asm = 1;
      const k = clamp(dt / p.dur);
      switch (p.anim) {
        case 'pop': sc = easeOutBack(k, 2.6); break;
        case 'drop': dy = 26 * (1 - easeOutBounce(k)); break;
        case 'rise': dy = -24 * (1 - easeOutCubic(k)); break;
        case 'zoom': sc = Math.max(0.001, easeOutCubic(k)); dz = -40 * (1 - easeOutCubic(k)); break;
        case 'spin': sc = easeOutBack(k, 2); rz = (1 - easeOutCubic(k)) * 3.5; break;
        case 'assemble': asm = k; break;
        case 'fly': if (p.from) { const e = easeOutCubic(k); dx = (p.from.x - p.base.x) * (1 - e); dy = (p.from.y - p.base.y) * (1 - e); dz = (p.from.z - p.base.z) * (1 - e); } break;
        default: break;
      }
      dy += Math.sin(t * p.bobF + p.ph) * p.bob;
      rz += Math.sin(t * p.bobF * 0.7 + p.ph * 1.3) * p.wob;
      sc *= 1 + p.beatAmt * bp;
      let ex = 0;
      if (t > p.t1) {
        const e = clamp((t - p.t1) / p.exitDur);
        if (p.exit === 'shrink') sc *= 1 - easeInCubic(e);
        else if (p.exit === 'explode') ex = e * 1.25;
        else if (p.exit === 'fall') dy -= 40 * easeInCubic(e);
        if (e >= 1 && p.exit !== 'explode') m.visible = false;
      }
      m.scale.setScalar(Math.max(1e-4, p.s * sc));
      m.position.set(p.base.x + dx, p.base.y + dy, p.base.z + dz);
      m.rotation.set(p.rot.x, p.rot.y + t * p.spinY, p.rot.z + rz + t * p.spin);
      const setU = (mm) => { const u = mm.material && mm.material.uniforms; if (u && u.uAssemble) { if (p.anim === 'assemble') u.uAssemble.value = asm; u.uExplode.value = ex; } };
      if (m.isInstancedMesh) setU(m); else m.traverse((c) => c.isInstancedMesh && setU(c));
      if (p.upd) p.upd(t, p);
    }
  }
  every(fn) { this.updaters.push(fn); }
  /** add an additive light layer (GlowField / LineField / Constellation / magic circle) driven by uTime */
  light(f, parent) {
    if (f.addTo) return f.addTo(this, parent);
    if (f.meshes) { (parent || this.scene).add(f.group); this.anim.push(...f.meshes); return f; }
    (parent || this.scene).add(f.mesh); this.anim.push(f.mesh); return f;
  }
  /** screen-locked text (rides with the camera): y = -0.5 bottom .. 0.5 top of the frame */
  overlay(str, o = {}) {
    if (this.camera.parent !== this.scene) this.scene.add(this.camera);
    const sty = o.style || { top: '#ffffff', bottom: '#e5e7eb', outline: '#000000', shine: 0.3, glow: 0.05 };
    const m = this.text(str, { ...sty, outlineWidth: 1, depth: o.depth ?? 1.2, seed: o.seed ?? 777, parent: this.camera });
    const visH = 2 * 10 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)), visW = visH * this.camera.aspect;
    const s = Math.min(o.size ?? 0.032, (visW * (o.fill ?? 0.86)) / (m.userData.w + 2));
    m.position.set(o.x ?? 0, (o.y ?? 0.34) * visH, -10);
    m.scale.setScalar(s);
    m.userData.s = s;
    return m;
  }
  // project a world point to screen uv (0..1, y up) + approx radius as a fraction of screen height
  project(p, worldRadius = 0) {
    this.camera.updateMatrixWorld();
    const v = p.clone().project(this.camera);
    const uv = new THREE.Vector2(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
    let r = 0;
    if (worldRadius) {
      const dist = this.camera.position.distanceTo(p);
      const vis = 2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
      r = worldRadius / vis;
    }
    return { uv, r, behind: v.z > 1 };
  }
  update(t) {
    this.bg.follow(this.camera, t);
    for (const m of this.anim) if (m.material && m.material.uniforms && m.material.uniforms.uTime) m.material.uniforms.uTime.value = t;
    this.updateProps(t);
    for (const f of this.updaters) f(t);
  }
}

/** simple fallback world used while developing */
export class TextWorld extends World {
  constructor(ctx, lines, o = {}) {
    super(ctx, o);
    this.block = this.lyrics(lines.map((id, i) => ({ line: id, y: 6 - i * 6, size: 0.22, keys: o.keys || [] })));
  }
  update(t) {
    this.look(0, 0, 40 - (t % 5) * 0.8, 0, 0, 0);
    super.update(t);
    this.block.update(t, this.beat);
  }
}

// ------------------------------------------------------------ shared builders
/** voxel city: buildings + lit windows */
export function buildCity(o = {}) {
  const R = o.rng;
  const bvox = [], wvox = [];
  const n = o.count ?? 40;
  const palB = o.bColors || ['#1b1033', '#241544', '#2d1a52', '#161029'];
  const palW = o.wColors || ['#ffd23f', '#ff9cc2', '#7df9ff', '#ffb86b'];
  for (let i = 0; i < n; i++) {
    const w = 3 + Math.floor(R() * 5), d = 3 + Math.floor(R() * 4), h = 6 + Math.floor(R() * (o.maxH ?? 22));
    const x = (o.x0 ?? -60) + R() * ((o.x1 ?? 60) - (o.x0 ?? -60));
    const z = (o.z0 ?? -20) - R() * (o.depth ?? 70);
    const y0 = o.ground ?? -12;
    bvox.push({ x, y: y0 + h / 2, z, sx: w, sy: h, sz: d, c: col(palB[Math.floor(R() * palB.length)]), g: 0 });
    for (let yy = 1; yy < h - 1; yy += 2) for (let xx = -w / 2 + 1; xx < w / 2 - 0.5; xx += 1.5) {
      if (R() < (o.lit ?? 0.45)) wvox.push({ x: x + xx + 0.25, y: y0 + yy + 0.5, z: z + d / 2 + 0.05, sx: 0.7, sy: 0.9, sz: 0.2, c: col(palW[Math.floor(R() * palW.length)]), g: 0.9 + R() * 1.2 });
    }
  }
  return { bvox, wvox };
}

/** a ring of cubes (pixel circle) in the XY plane */
export function ringVoxels(radius, colorHex, o = {}) {
  const out = [];
  const n = Math.max(12, Math.round(radius * 2 * Math.PI / (o.step ?? 1)));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push({ x: Math.round(Math.cos(a) * radius), y: Math.round(Math.sin(a) * radius), z: 0, sz: o.depth ?? 1, c: col(colorHex), g: o.glow ?? 1 });
  }
  const seen = new Set();
  return out.filter((v) => { const k = v.x + ',' + v.y; if (seen.has(k)) return false; seen.add(k); return true; });
}

/** set uniforms on every voxel mesh inside an object */
export function setU(obj, name, value) {
  obj.traverse((c) => { const u = c.material && c.material.uniforms; if (u && u[name]) { if (u[name].value && u[name].value.set && typeof value !== 'number') u[name].value.set(value); else u[name].value = value; } });
}
