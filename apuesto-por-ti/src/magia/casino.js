// Casino kit (voxel): slot machine with real spinning reels, roulette wheel + ball, revolver cylinder,
// dice, playing cards, poker chips, 7-segment LED counter, marquee bulbs. Everything is driven by t.
import * as THREE from 'three';
import { voxelMesh, col, spriteMesh, textMesh } from '../voxel.js';
import { CubeCloud } from '../particles.js';
import { clamp, easeOutCubic, easeInOutCubic, easeOutBack, rng, lerp } from '../util.js';

// ------------------------------------------------------------------ pixel sprites
export const SEVEN = {
  rows: [
    'RRRRRRRRRR',
    'RWWWWWWWRR',
    'RRRRRRRRRR',
    '.......RRR',
    '......RRR.',
    '.....RRR..',
    '.....RRR..',
    '....RRR...',
    '....RRR...',
    '...RRRR...',
    '...RRR....',
    '...RRR....',
  ],
  pal: { R: { c: '#ff2e4c', g: 0.35 }, W: { c: '#ffd6dc', g: 0.6 } },
};
export const seven = (c, hi = '#ffffff') => ({ rows: SEVEN.rows, pal: { R: { c, g: 0.35 }, W: { c: hi, g: 0.6 } } });
export const CHERRY = {
  rows: [
    '.......GG...',
    '......G.G...',
    '.....G...G..',
    '....G....G..',
    '.RRR....RRR.',
    'RWRRR..RWRRR',
    'RRRRR..RRRRR',
    'RRRRr..RRRRr',
    '.RRr....RRr.',
  ],
  pal: { R: { c: '#ff2e4c', g: 0.25 }, r: '#a3123a', W: { c: '#ffd0d8', g: 0.6 }, G: { c: '#3ddc84', g: 0.2 } },
};
export const BELL = {
  rows: [
    '.....Y.....',
    '....YYY....',
    '...YWYYY...',
    '..YWYYYYY..',
    '..YWYYYYY..',
    '..YYYYYYY..',
    '.YYYYYYYYY.',
    '.YYYYYYYYY.',
    'YYYYYYYYYYY',
    'ooooooooooo',
    '....YYY....',
  ],
  pal: { Y: { c: '#ffc21f', g: 0.35 }, W: { c: '#fff6c2', g: 0.6 }, o: '#b45309' },
};
export const GEM = {
  rows: [
    '..CCCCCCC..',
    '.CWCCCCCCC.',
    'CWCCCCCCCCC',
    'ccccccccccc',
    '.cCCCCCCCc.',
    '..cCCCCCc..',
    '...cCCCc...',
    '....cCc....',
    '.....c.....',
  ],
  pal: { C: { c: '#38e8ff', g: 0.45 }, c: { c: '#0e7490', g: 0.2 }, W: { c: '#ffffff', g: 0.9 } },
};
export const STAR5 = {
  rows: [
    '.....P.....',
    '....PPP....',
    '....PWP....',
    'PPPPPWPPPPP',
    '.PPPPPPPPP.',
    '..PPPPPPP..',
    '..PPPPPPP..',
    '.PPPP.PPPP.',
    '.PPP...PPP.',
    'PP.......PP',
  ],
  pal: { P: { c: '#ff5fd0', g: 0.5 }, W: { c: '#ffffff', g: 1.0 } },
};
export const star5 = (c, hi = '#ffffff', g = 0.5) => ({ rows: STAR5.rows, pal: { P: { c, g }, W: { c: hi, g: 1.0 } } });
export const SPADE = {
  rows: ['...K...', '..KKK..', '.KKKKK.', 'KKKKKKK', 'KKKKKKK', '.KK.KK.', '...K...', '..KKK..'],
  pal: { K: '#1b1033' },
};
export const DIAMOND = {
  rows: ['...R...', '..RRR..', '.RRRRR.', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'],
  pal: { R: { c: '#ff2e6e', g: 0.15 } },
};

// ------------------------------------------------------------------ chips
/** poker chip voxels: radius r (pixels), stripes on the rim, optional centre sprite colour */
export function chipVoxels(main, o = {}) {
  const r = o.r ?? 7, out = [];
  const cM = col(main), cW = col(o.stripe || '#ffffff'), cD = col(o.dark || '#1b1033'), cC = col(o.center || main);
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, y);
    if (d > r + 0.35) continue;
    let c = cM, g = 0.08;
    if (d > r - 1.6) { const a = Math.atan2(y, x); c = (Math.floor((a / (Math.PI * 2) + 1) * 12) % 2) ? cW : cM; g = 0.15; }
    else if (d > r - 2.6) c = cD;
    else if (d < r - 4.2) { c = cC; g = 0.2; }
    out.push({ x, y, z: 0, sz: o.depth ?? 1.6, c, g });
  }
  return out;
}
export function chipMesh(main, o = {}) { return voxelMesh(chipVoxels(main, o), { seed: o.seed ?? 7 }); }

// ------------------------------------------------------------------ dice
const PIPS = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]] };
/** a die 6 units wide centred on the origin. faces: +z 1, -z 6, +x 3, -x 4, +y 2, -y 5 */
export function diceMesh(o = {}) {
  const body = col(o.body || '#fff6f0'), pip = col(o.pip || '#ff2e4c'), pip1 = col(o.one || o.pip || '#ff2e4c');
  const v = [{ x: 0, y: 0, z: 0, sx: 6, sy: 6, sz: 6, c: body, g: o.glow ?? 0.05 }];
  const face = (n, place) => { for (const [a, b] of PIPS[n]) { const p = place(a * 1.7, b * 1.7); v.push({ ...p, c: n === 1 ? pip1 : pip, g: 0.3 }); } };
  const s = n => (n === 1 ? 1.5 : 1.05);
  face(1, (a, b) => ({ x: a, y: b, z: 3.02, sx: s(1), sy: s(1), sz: 0.3 }));
  face(6, (a, b) => ({ x: -a, y: b, z: -3.02, sx: s(6), sy: s(6), sz: 0.3 }));
  face(3, (a, b) => ({ x: 3.02, y: b, z: -a, sx: 0.3, sy: s(3), sz: s(3) }));
  face(4, (a, b) => ({ x: -3.02, y: b, z: a, sx: 0.3, sy: s(4), sz: s(4) }));
  face(2, (a, b) => ({ x: a, y: 3.02, z: -b, sx: s(2), sy: 0.3, sz: s(2) }));
  face(5, (a, b) => ({ x: a, y: -3.02, z: b, sx: s(5), sy: 0.3, sz: s(5) }));
  return voxelMesh(v, { seed: o.seed ?? 31, edge: 0.35 });
}
/** rotation (Euler xyz) that puts face n towards +z (the camera) */
export const DICE_FACE = { 1: [0, 0, 0], 6: [0, Math.PI, 0], 3: [0, -Math.PI / 2, 0], 4: [0, Math.PI / 2, 0], 2: [Math.PI / 2, 0, 0], 5: [-Math.PI / 2, 0, 0] };

// ------------------------------------------------------------------ playing cards
/** card group (5x7 units) with a rank and a suit sprite on the front, patterned back */
export function cardGroup(rank, suitSprite, o = {}) {
  const g = new THREE.Group();
  const front = voxelMesh([{ x: 0, y: 0, z: 0.06, sx: 5, sy: 7, sz: 0.1, c: col(o.face || '#fffaf0'), g: 0.06 }], { seed: 3 });
  const backV = [{ x: 0, y: 0, z: -0.06, sx: 5, sy: 7, sz: 0.1, c: col(o.back || '#5b21b6'), g: 0.05 }];
  const R = rng(o.seed ?? 5);
  for (let i = 0; i < 18; i++) backV.push({ x: (R() - 0.5) * 3.8, y: (R() - 0.5) * 5.8, z: -0.13, sx: 0.35, sy: 0.35, sz: 0.06, c: col(o.backDot || '#ffd23f'), g: 0.6 });
  backV.push({ x: 0, y: 0, z: -0.12, sx: 4.4, sy: 6.4, sz: 0.04, c: col(o.backLine || '#a855f7'), g: 0.2 });
  const back = voxelMesh(backV, { seed: 4 });
  g.add(front, back);
  const rc = o.rankColor || '#1b1033';
  const rk = textMesh(rank, { top: rc, bottom: rc, depth: 0.6, seed: 6 }); rk.scale.setScalar(0.16); rk.position.set(-1.45, 2.45, 0.14); g.add(rk);
  const rk2 = textMesh(rank, { top: rc, bottom: rc, depth: 0.6, seed: 7 }); rk2.scale.setScalar(0.16); rk2.position.set(1.45, -2.45, 0.14); rk2.rotation.z = Math.PI; g.add(rk2);
  const su = spriteMesh(suitSprite, { depth: 0.8, puff: 0.25, seed: 8 }); su.scale.setScalar(o.suitScale ?? 0.28); su.position.set(0, 0, 0.16); g.add(su);
  g.userData.parts = [front, back, rk, rk2, su];
  return g;
}

// ------------------------------------------------------------------ 7-segment LED display
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd', '-': 'g', ' ': '' };
/** LED display with n characters ('8' cells and ':' cells). update(text) lights the segments. */
export class Led7 {
  constructor(layout = '8:88', o = {}) {
    this.on = new THREE.Color(o.on || '#ff3355').multiplyScalar(o.bright ?? 2.2);
    this.off = new THREE.Color(o.off || '#2a0a14');
    const cells = []; let x = 0; const W = 4, H = 7, gap = 1.6;
    for (const ch of layout) {
      if (ch === ':') { cells.push({ type: ':', x: x + 0.6 }); x += 2.2; }
      else { cells.push({ type: '8', x: x + W / 2 }); x += W + gap; }
    }
    this.width = x - gap; this.cells = cells;
    const segs = [];
    for (const [ci, c] of cells.entries()) {
      if (c.type === ':') { segs.push({ ci, s: ':', x: c.x, y: 1.6, sx: 0.9, sy: 0.9 }, { ci, s: ':', x: c.x, y: -1.6, sx: 0.9, sy: 0.9 }); continue; }
      const L = { a: [0, H / 2, 1], b: [W / 2, H / 4, 0], c: [W / 2, -H / 4, 0], d: [0, -H / 2, 1], e: [-W / 2, -H / 4, 0], f: [-W / 2, H / 4, 0], g: [0, 0, 1] };
      for (const [s, [sx, sy, hor]] of Object.entries(L)) segs.push({ ci, s, x: c.x + sx, y: sy, sx: hor ? W - 0.9 : 0.8, sy: hor ? 0.8 : H / 2 - 0.9 });
    }
    this.segs = segs;
    this.cloud = new CubeCloud(segs.length, ['#ffffff'], { seed: 51, glow: o.glow ?? 0.9 });
    this.mesh = this.cloud.mesh;
    segs.forEach((s, i) => this.cloud.set(i, s.x - this.width / 2, s.y, 0, 1, 0, 0, 0, s.sx, s.sy, o.depth ?? 0.8));
    this.cloud.done();
    this.text = null;
  }
  update(text) {
    if (text === this.text) return; this.text = text;
    const chars = [...text]; let k = 0; const map = [];
    for (const c of this.cells) map.push(c.type === ':' ? ':' : (chars.filter((q) => q !== ':')[k++] ?? ' '));
    this.segs.forEach((s, i) => {
      const lit = s.s === ':' ? true : (SEG[map[s.ci]] || '').includes(s.s);
      this.mesh.setColorAt(i, lit ? this.on : this.off);
    });
    this.mesh.instanceColor.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ marquee bulbs
/** bulbs along a closed path; chase(t) animates them like casino lights */
export class Marquee {
  constructor(points, o = {}) {
    this.n = points.length;
    this.cols = (o.colors || ['#ffd23f']).map((c) => new THREE.Color(c));
    this.cloud = new CubeCloud(this.n, ['#ffffff'], { seed: 61, glow: o.glow ?? 1.2 });
    this.mesh = this.cloud.mesh;
    points.forEach((p, i) => this.cloud.set(i, p[0], p[1], p[2] ?? 0, o.size ?? 0.7));
    this.cloud.done();
    this.tmp = new THREE.Color();
    this.speed = o.speed ?? 8; this.mode = o.mode ?? 'chase';
  }
  update(t, boost = 0) {
    for (let i = 0; i < this.n; i++) {
      let on;
      if (this.mode === 'chase') on = ((i + Math.floor(t * this.speed)) % 3) === 0;
      else if (this.mode === 'blink') on = (Math.floor(t * this.speed) + i) % 2 === 0;
      else on = Math.sin(i * 0.7 - t * this.speed) > 0;
      const c = this.cols[i % this.cols.length];
      this.tmp.copy(c).multiplyScalar(on ? 2.2 + boost : 0.25 + boost * 0.5);
      this.mesh.setColorAt(i, this.tmp);
    }
    this.mesh.instanceColor.needsUpdate = true;
  }
}
export function rectPath(w, h, step = 1.4) {
  const out = [];
  const nx = Math.max(2, Math.round(w / step)), ny = Math.max(2, Math.round(h / step));
  for (let i = 0; i < nx; i++) out.push([-w / 2 + (i / nx) * w, h / 2]);
  for (let i = 0; i < ny; i++) out.push([w / 2, h / 2 - (i / ny) * h]);
  for (let i = 0; i < nx; i++) out.push([w / 2 - (i / nx) * w, -h / 2]);
  for (let i = 0; i < ny; i++) out.push([-w / 2, -h / 2 + (i / ny) * h]);
  return out;
}

// ------------------------------------------------------------------ slot machine
/**
 * Slot machine with 3 (or n) real reels. o.symbols: sprite list for one reel strip.
 * spins: per reel {t0, t1, target, speed} -> spins from t0, lands on symbol `target` at t1 with a bounce.
 */
export class SlotMachine {
  constructor(o = {}) {
    this.group = new THREE.Group();
    const syms = o.symbols || [seven('#ff2e4c'), CHERRY, BELL, GEM, star5('#ff5fd0'), CHERRY, BELL, seven('#ffc21f')];
    this.K = syms.length; this.R = o.radius ?? 7.2; this.gap = o.reelGap ?? 7.4; this.n = o.reels ?? 3;
    this.spins = o.spins || [];
    this.reels = [];
    for (let r = 0; r < this.n; r++) {
      const reel = new THREE.Group();
      reel.position.x = (r - (this.n - 1) / 2) * this.gap;
      // strip background (cream drum)
      const sv = [];
      const segN = 28;
      for (let i = 0; i < segN; i++) {
        const a = (i / segN) * Math.PI * 2;
        sv.push({ x: 0, y: Math.sin(a) * this.R, z: Math.cos(a) * this.R, sx: 6.6, sy: (2 * Math.PI * this.R) / segN + 0.06, sz: 0.4, c: col(i % 2 ? '#fff4e6' : '#fbe9d7'), g: 0.12 });
      }
      const strip = voxelMesh(sv, { seed: 70 + r });
      // orient each strip voxel tangent to the drum
      const d = new THREE.Object3D();
      sv.forEach((v, i) => { const a = (i / segN) * Math.PI * 2; d.position.set(0, Math.sin(a) * this.R, Math.cos(a) * this.R); d.rotation.set(-a, 0, 0); d.scale.set(v.sx, v.sy, v.sz); d.updateMatrix(); strip.setMatrixAt(i, d.matrix); });
      strip.instanceMatrix.needsUpdate = true;
      reel.add(strip);
      syms.forEach((sp, i) => {
        const m = spriteMesh(sp, { depth: 1.2, puff: 0.45, outline: '#2a0a14', seed: 80 + r * 10 + i });
        const a = (i / this.K) * Math.PI * 2;
        m.position.set(0, Math.sin(a) * (this.R + 0.45), Math.cos(a) * (this.R + 0.45));
        m.rotation.x = -a;
        m.scale.setScalar(o.symScale ?? 0.42);
        reel.add(m);
      });
      this.group.add(reel);
      this.reels.push(reel);
    }
    // cabinet: frame, window shadow, marquee, title, lever
    const fw = this.gap * this.n + 1.6, fh = 9.6;
    const fv = [];
    const frameC = col(o.frame || '#ffc21f'), dark = col(o.dark || '#1a0b2e');
    fv.push({ x: 0, y: fh / 2 + 0.6, z: this.R + 0.4, sx: fw + 2.4, sy: 1.2, sz: 1.4, c: frameC, g: 0.25 });
    fv.push({ x: 0, y: -fh / 2 - 0.6, z: this.R + 0.4, sx: fw + 2.4, sy: 1.2, sz: 1.4, c: frameC, g: 0.25 });
    fv.push({ x: -fw / 2 - 0.6, y: 0, z: this.R + 0.4, sx: 1.2, sy: fh + 2.4, sz: 1.4, c: frameC, g: 0.25 });
    fv.push({ x: fw / 2 + 0.6, y: 0, z: this.R + 0.4, sx: 1.2, sy: fh + 2.4, sz: 1.4, c: frameC, g: 0.25 });
    for (let r = 1; r < this.n; r++) fv.push({ x: (r - this.n / 2) * this.gap, y: 0, z: this.R + 0.3, sx: 0.5, sy: fh, sz: 1.0, c: frameC, g: 0.2 });
    // cabinet body behind/around
    fv.push({ x: 0, y: 0, z: -1, sx: fw + 6, sy: fh + 14, sz: this.R * 2 + 1, c: dark, g: 0.0 });
    fv.push({ x: 0, y: fh / 2 + 4.2, z: this.R - 0.2, sx: fw + 4, sy: 5.2, sz: 2.4, c: col(o.top || '#7c1d6f'), g: 0.1 });
    // payline
    fv.push({ x: 0, y: 0, z: this.R + 1.25, sx: fw, sy: 0.18, sz: 0.1, c: col('#ff3355'), g: 1.2 });
    this.frame = voxelMesh(fv, { seed: 90 });
    this.group.add(this.frame);
    this.marquee = new Marquee(rectPath(fw + 3.4, fh + 3.4, 1.35).map(([x, y]) => [x, y, this.R + 1.2]), { colors: o.bulbs || ['#ffd23f', '#ff5fd0', '#38e8ff'], speed: 10, size: 0.62 });
    this.group.add(this.marquee.mesh);
    if (o.title !== false) {
      this.title = textMesh(o.title || 'JACKPOT', { top: '#ffffff', bottom: '#ffd23f', outline: '#3a1500', depth: 2, shine: 0.6, glow: 0.25, seed: 95 });
      this.title.scale.setScalar(o.titleScale ?? 0.36); this.title.position.set(0, fh / 2 + 4.2, this.R + 1.2);
      this.group.add(this.title);
    }
    // lever
    const lv = [];
    for (let i = 0; i < 10; i++) lv.push({ x: 0, y: i * 0.8, z: 0, sx: 0.5, sy: 0.85, sz: 0.5, c: col('#d1d5db'), g: 0.1 });
    this.lever = new THREE.Group();
    this.lever.add(voxelMesh(lv, { seed: 96 }));
    const knob = spriteMesh({ rows: ['.RRR.', 'RWRRR', 'RRRRR', 'RRRRR', '.RRR.'], pal: { R: { c: '#ff2e4c', g: 0.3 }, W: { c: '#ffffff', g: 0.8 } } }, { depth: 3, puff: 0.6, seed: 97 });
    knob.scale.setScalar(0.42); knob.position.set(0, 8.4, 0); this.lever.add(knob);
    this.lever.position.set(fw / 2 + 2.2, 0.5, this.R - 1);
    this.group.add(this.lever);
    this.pull = o.pull ?? null; // time the lever is pulled
    this.fw = fw; this.fh = fh;
  }
  reelAngle(r, t) {
    const s = this.spins[r];
    const step = (Math.PI * 2) / this.K;
    const base = r * 1.3;
    if (!s || t < s.t0) return base;
    const w = s.speed ?? 26; // rad/s
    const targetA = s.target * step;
    if (t < s.t1 - 0.25) return base + w * (t - s.t0);
    // final angle: the target symbol faces the camera (angle 0 means the symbol at a=0 faces +z)
    const tEase = s.t1 - 0.25;
    const a0 = base + w * (tEase - s.t0);
    let aF = targetA + Math.ceil((a0 - targetA) / (Math.PI * 2) + 0.25) * Math.PI * 2;
    const k = clamp((t - tEase) / 0.25);
    const kk = k < 1 ? easeOutCubic(k) : 1;
    const over = t > s.t1 ? Math.sin((t - s.t1) * 26) * Math.exp(-(t - s.t1) * 9) * 0.12 : 0;
    return a0 + (aF - a0) * kk + over;
  }
  update(t, boost = 0) {
    this.reels.forEach((reel, r) => { reel.rotation.x = this.reelAngle(r, t); });
    this.marquee.update(t, boost);
    if (this.pull !== null) {
      const k = t - this.pull;
      this.lever.rotation.x = k < 0 ? 0 : k < 0.18 ? -1.1 * easeOutCubic(k / 0.18) : -1.1 * (1 - easeOutBack(clamp((k - 0.18) / 0.45), 2.2));
    }
  }
}

// ------------------------------------------------------------------ roulette wheel
export class Roulette {
  constructor(o = {}) {
    this.group = new THREE.Group();
    this.N = o.pockets ?? 37; this.R = o.radius ?? 14;
    const v = [];
    const A = o.colA || '#ff2e6e', B = o.colB || '#140a24', Z = o.zero || '#ffc21f';
    const d = new THREE.Object3D(); const mats = [];
    const push = (x, y, z, sx, sy, sz, rotY, c, g) => { v.push({ x, y, z, sx, sy, sz, c: col(c), g }); mats.push([x, y, z, sx, sy, sz, rotY]); };
    for (let i = 0; i < this.N; i++) {
      const a = (i / this.N) * Math.PI * 2;
      const c = i === 0 ? Z : i % 2 ? A : B;
      for (const [rr, w, h] of [[this.R * 0.78, 2.0, 0.6], [this.R * 0.9, 2.2, 0.8]]) push(Math.cos(a) * rr, h * 0.5, Math.sin(a) * rr, (2 * Math.PI * rr) / this.N + 0.05, h, w, -a, c, i === 0 ? 0.5 : 0.12);
      // gold frets between pockets
      const af = a + Math.PI / this.N;
      push(Math.cos(af) * this.R * 0.84, 0.9, Math.sin(af) * this.R * 0.84, 0.18, 0.7, this.R * 0.26, -af, '#ffd23f', 0.5);
    }
    // inner cone rings, outer rim (wood / purple)
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      push(Math.cos(a) * this.R * 1.02, 1.2, Math.sin(a) * this.R * 1.02, (2 * Math.PI * this.R * 1.02) / 64 + 0.05, 2.6, 1.4, -a, o.rim || '#5b21b6', 0.1);
      push(Math.cos(a) * this.R * 1.12, 2.0, Math.sin(a) * this.R * 1.12, (2 * Math.PI * this.R * 1.12) / 64 + 0.05, 1.2, 1.4, -a, '#ffd23f', 0.35);
      push(Math.cos(a) * this.R * 0.6, 0.25, Math.sin(a) * this.R * 0.6, (2 * Math.PI * this.R * 0.6) / 64 + 0.05, 0.5, this.R * 0.18, -a, o.inner || '#2e1065', 0.08);
    }
    for (let k = 0; k < 4; k++) { const rr = this.R * (0.42 - k * 0.09); for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; push(Math.cos(a) * rr, 0.6 + k * 0.55, Math.sin(a) * rr, (2 * Math.PI * rr) / 32 + 0.05, 0.6, 1.1, -a, k % 2 ? '#ffd23f' : '#b45309', 0.25); } }
    // turret spokes
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; for (let j = 0; j < 6; j++) push(Math.cos(a) * j * 0.9, 3.2, Math.sin(a) * j * 0.9, 0.9, 0.5, 0.5, -a, '#ffe68a', 0.5); }
    push(0, 3.6, 0, 1.4, 1.6, 1.4, 0, '#ffffff', 0.6);
    this.wheel = voxelMesh(v, { seed: 101 });
    mats.forEach(([x, y, z, sx, sy, sz, ry], i) => { d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.scale.set(sx, sy, sz); d.updateMatrix(); this.wheel.setMatrixAt(i, d.matrix); });
    this.wheel.instanceMatrix.needsUpdate = true;
    this.group.add(this.wheel);
    this.ball = voxelMesh([{ x: 0, y: 0, z: 0, sx: 1.1, sy: 1.1, sz: 1.1, c: col('#ffffff'), g: 0.7 }], { seed: 102, geometry: new THREE.SphereGeometry(0.5, 16, 12) });
    this.group.add(this.ball);
    this.spinW = o.spin ?? 1.6; this.ballW = o.ballSpin ?? -5.5;
    this.drop = o.drop ?? 1e9; // time the ball falls into a pocket
    this.pocket = o.pocket ?? 0;
  }
  wheelAngle(t) { return t * this.spinW; }
  update(t) {
    const wa = this.wheelAngle(t);
    this.wheel.rotation.y = wa;
    const dt = t - this.drop;
    let a, r, y;
    if (dt < 0) { a = t * this.ballW; r = this.R * 1.06; y = 2.3 + 0.15 * Math.abs(Math.sin(t * 9)); }
    else {
      // ball spirals in and locks into the pocket, then rides with the wheel
      const k = clamp(dt / 0.55);
      const pa = -((this.pocket / this.N) * Math.PI * 2) - wa; // pocket angle in world
      const aFree = this.drop * this.ballW + this.ballW * 0.6 * dt;
      a = k < 1 ? lerp(aFree, pa + Math.round((aFree - pa) / (Math.PI * 2)) * Math.PI * 2, easeOutCubic(k)) : pa;
      r = lerp(this.R * 1.06, this.R * 0.84, easeOutCubic(k));
      y = 1.2 + 1.1 * (1 - k) + (k < 1 ? Math.abs(Math.sin(k * 18)) * 1.2 * (1 - k) : 0);
    }
    this.ball.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
  }
}

// ------------------------------------------------------------------ revolver cylinder ("ruleta rusa")
export class Cylinder {
  constructor(o = {}) {
    this.group = new THREE.Group();
    const v = [], R = 9;
    const body = col(o.body || '#6b7280'), bodyD = col('#374151'), hi = col('#d1d5db');
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, y); if (d > R + 0.3) continue;
      let inHole = false;
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 2; if (Math.hypot(x - Math.cos(a) * 5.4, y - Math.sin(a) * 5.4) < 2.3) inHole = true; }
      if (inHole) { v.push({ x, y, z: -1.5, sz: 1, c: col('#0b0b12'), g: 0 }); continue; }
      const c = d > R - 1.2 ? bodyD : (x + y < -6 && d > R - 3.5) ? hi : body;
      v.push({ x, y, z: 0, sz: 4, c, g: 0.05 });
    }
    for (let k = 0; k < 6; k++) { // flutes on the rim
      const a = (k / 6) * Math.PI * 2 + Math.PI / 2 + Math.PI / 6;
      v.push({ x: Math.cos(a) * (R - 0.4), y: Math.sin(a) * (R - 0.4), z: 0.3, sx: 2, sy: 2, sz: 4.4, c: bodyD, g: 0 });
    }
    v.push({ x: 0, y: 0, z: 2.2, sx: 2.2, sy: 2.2, sz: 1, c: hi, g: 0.2 });
    this.body = voxelMesh(v, { seed: 111 });
    this.group.add(this.body);
    this.bullets = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 2;
      const bv = [];
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { if (x * x + y * y > 5) continue; bv.push({ x, y, z: 0, sz: 3, c: col(x * x + y * y <= 1 ? '#fff1b8' : '#ffc21f'), g: x * x + y * y <= 1 ? 0.6 : 0.3 }); }
      const b = voxelMesh(bv, { seed: 120 + k });
      b.position.set(Math.cos(a) * 5.4, Math.sin(a) * 5.4, 0.6);
      this.group.add(b); this.bullets.push({ m: b, t: o.load ? o.load[k] : -1 });
    }
    this.clicks = o.clicks || []; this.spinT = o.spinT ?? null; this.spinEnd = o.spinEnd ?? null;
  }
  update(t) {
    let rot = 0;
    for (const c of this.clicks) if (t >= c) rot += Math.PI / 3 * easeOutBack(clamp((t - c) / 0.12), 2.5);
    if (this.spinT !== null && t > this.spinT) {
      const e = this.spinEnd ?? this.spinT + 1.5;
      const k = clamp((t - this.spinT) / (e - this.spinT));
      rot += (1 - Math.pow(1 - k, 3)) * Math.PI * 2 * 4 + Math.PI / 3 * Math.round(k * 0);
    }
    this.group.rotation.z = -rot;
    for (const b of this.bullets) {
      const k = b.t < 0 ? 0 : clamp((t - b.t) / 0.16);
      b.m.visible = t >= b.t && b.t >= 0;
      b.m.position.z = 0.6 + 6 * (1 - easeOutCubic(k));
      b.m.scale.setScalar(0.8 + 0.2 * easeOutBack(k, 3));
    }
  }
}
