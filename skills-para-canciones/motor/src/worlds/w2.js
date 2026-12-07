// Worlds 5-8: Reze's verse. Festival night -> goofy sunburst -> chalkboard -> the bomb countdown.
import * as THREE from 'three';
import { World, buildCity } from './base.js';
import { HEART, LANTERN, GOOFY, APPLE, STAR, DROP, BOMB, SPARKLE, SUN, heartColored } from '../sprites.js';
import { CubeCloud, Burst } from '../particles.js';
import { col } from '../voxel.js';
import { rng, clamp, smooth, easeInCubic, easeOutBack, fbm1 } from '../util.js';

/** firework whose sparks fly out into a heart shape */
export class HeartFirework extends CubeCloud {
  constructor(n, colors, o = {}) {
    super(n, colors, o);
    Object.assign(this, { t0: o.t0 ?? 0, origin: o.origin || new THREE.Vector3(), size: o.size ?? 0.6, R: o.radius ?? 16, life: o.life ?? 2.4 });
    this.center = this.origin.clone().add(new THREE.Vector3(0, -2.5 * this.R / 16, 0));
  }
  update(t) {
    const dt = t - this.t0;
    this.mesh.visible = dt >= 0 && dt < this.life;
    if (!this.mesh.visible) return;
    const grow = 1 - Math.exp(-dt * 6);
    for (let i = 0; i < this.n; i++) {
      const r = this.rand[i];
      const th = (i / this.n) * Math.PI * 2;
      const hx = 16 * Math.sin(th) ** 3, hy = 13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th);
      const inner = r[0] < 0.25 ? 0.55 + r[1] * 0.35 : 0.94 + 0.12 * r[1];
      const rr = (this.R / 16) * inner;
      const tw = 0.65 + 0.35 * Math.sin(t * 25 + r[3] * 20);
      const s = this.size * (1 - smooth(this.life * 0.55, this.life, dt)) * (0.6 + 0.6 * r[2]) * tw;
      this.set(i, this.origin.x + hx * rr * grow, this.origin.y + hy * rr * grow - 2.5 * dt * dt, this.origin.z + (r[4] - 0.5) * 3, s, dt * 4 * r[4], dt * 3 * r[5], 0);
    }
    this.done();
  }
}

function lanternString(world, o) {
  const { x0, x1, y, z, sag, n, scale, seed } = o;
  const g = new THREE.Group();
  const str = [];
  const xm = (x0 + x1) / 2, hs = (x1 - x0) / 2;
  const yAt = (x) => y - sag * (1 - ((x - xm) / hs) ** 2);
  for (let x = x0; x <= x1; x += 0.7) str.push({ x, y: yAt(x), z, sx: 0.35, sy: 0.35, sz: 0.35, c: col('#2a1a24'), g: 0 });
  world.voxels(str, { parent: g, seed });
  const lan = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * (x1 - x0) / n;
    const m = world.sprite(LANTERN, { pos: [x, yAt(x) - 6.5 * scale, z], scale, depth: 1.5, puff: 0.6, parent: g, seed: seed + i + 1 });
    lan.push({ m, ph: i * 1.7 });
  }
  world.add(g);
  return { g, lan };
}

// ------------------------------------------------------------------ W5: walking together at the festival
export class Pasear extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#070322', mid: '#2b0f55', bottom: '#ff6a4d', midPos: 0.32, stars: 0.5, starBright: 1.3, bands: 0.07 }, fog: ['#3a1546', 50, 200] });
    const R = rng(51);
    this.strings = [
      lanternString(this, { x0: -30, x1: 30, y: 17, z: -8, sag: 4, n: 7, scale: 0.42, seed: 510 }),
      lanternString(this, { x0: -45, x1: 45, y: 24, z: -40, sag: 6, n: 10, scale: 0.5, seed: 530 }),
    ];
    // festival stalls glowing on the horizon
    const { bvox, wvox } = buildCity({ rng: R, count: 60, x0: -110, x1: 110, z0: -60, depth: 60, ground: -24, maxH: 8, lit: 0.85, bColors: ['#2a1238', '#3a1848'], wColors: ['#ffb347', '#ff6a4d', '#ffd23f', '#ff9cc2'] });
    this.voxels(bvox, { seed: 541 }); this.voxels(wvox, { seed: 542 });
    this.voxels([{ x: 0, y: -24.5, z: -60, sx: 300, sy: 1, sz: 220, c: col('#1c0b2b'), g: 0 }], { seed: 543 });
    // the couple: two little hearts walking side by side
    this.walkers = [heartColored('#c084fc', '#6d28d9'), heartColored('#ff8a1f', '#c2410c')].map((sp, i) =>
      this.sprite(sp, { scale: 0.3, depth: 1.2, puff: 0.6, outline: '#1b0a2a', seed: 550 + i }));
    // fireworks on the strong beats
    const fw = [[12.03, -18, 30, '#ffd23f'], [12.6, 20, 34, '#38e8ff'], [13.08, -6, 40, '#ff7ab6'], [13.35, 16, 26, '#c084fc'], [13.85, -16, 36, '#3ddc84']];
    this.fw = fw.map(([t0, x, y, c], i) => { const b = new Burst(90, [c, '#ffffff', c], { t0, speed: 24, drag: 2.6, gravity: 5, life: 1.5, size: 0.55, origin: new THREE.Vector3(x, y, -85), flat: 1, spin: 6, seed: 560 + i, glow: 1.4 }); this.add(b.mesh); return b; });
    this.heartFw = new HeartFirework(260, ['#ff2e6e', '#ff7ab6', '#ffffff'], { t0: 14.12, origin: new THREE.Vector3(0, 40, -85), radius: 20, size: 0.8, seed: 570, glow: 1.5 });
    this.add(this.heartFw.mesh);
    this.trail = new CubeCloud(24, ['#ffd6e4', '#ffffff'], { seed: 571, glow: 2 });
    this.add(this.trail.mesh);

    this.A = this.lyrics([{ line: 'L5', y: 0, size: 0.21, keys: ['VEAN'], keySize: 0.4, breakBefore: ['QUE', 'VEAN'], maxW: 15.6, keyDepth: 3.5 }], { pos: [0, 2, 0] });
    this.B = this.lyrics([{ line: 'L5b', y: 0, size: 0.28, keys: ['CONTIGO', 'PASEAR'], keySize: 0.32, breakBefore: ['A', 'PASEAR'], maxW: 15.6 }], { pos: [0, -9, -4] });
  }
  portal(t) { return this.project(this.heartFw.center, 21); }
  update(t) {
    this.camPath(t, [
      [11.3, ...this.frame(this.A, 40, { x: -8, y: 1 }), 0.1],
      [11.9, ...this.frame(this.A, 36, { x: -5.5 }), 0.05, 'x'],
      [13.25, ...this.frame(this.A, 34, { x: -1.5 }), 0.02, 's'],
      [13.55, ...this.frame(this.B, 36), -0.02, 'q'],
      [14.2, ...this.frame(this.B, 33.5, { x: 2.5 }), -0.05, 's'],
      [14.55, [0, 15, 10], [0, 37, -85], 0.05, 'io'],
      [14.95, [0, 26, -48], [0, 37, -85], 0.18, 'i'],
    ], { hand: 0.3, seed: 5 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 13.62, exitStyle: 'shrink' });
    this.B.update(t, this.beat);
    for (const s of this.strings) for (const l of s.lan) { l.m.rotation.z = Math.sin(t * 2.2 + l.ph) * 0.12; }
    // walkers stroll left -> right, hopping on the beat
    const ph = this.beat.phase(t);
    this.walkers.forEach((m, i) => {
      const x = -14 + (t - 11.45) * 5.5 + i * 4.2;
      m.position.set(x, -23.4 + Math.abs(Math.sin((ph + i * 0.5) * Math.PI)) * 1.3, -2 + i * 0.5);
      m.rotation.z = Math.sin((ph + i * 0.5) * Math.PI * 2) * 0.15;
    });
    for (const b of this.fw) b.update(t);
    this.heartFw.update(t);
    // rocket trail 13.8 -> 14.15
    const k = clamp((t - 13.8) / 0.33);
    this.trail.mesh.visible = t > 13.8 && t < 14.3;
    for (let i = 0; i < 24; i++) {
      const kk = clamp(k - i * 0.025);
      this.trail.set(i, Math.sin(kk * 9) * 0.6, -10 + kk * 50, -85, 0.7 * (1 - i / 24) * (kk > 0 ? 1 : 0));
    }
    this.trail.done();
  }
}

// ------------------------------------------------------------------ W6: "pon cara de tonto"
export class Tonto extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 1, rays: 22, rayA: '#ffd23f', rayB: '#ffb02e', stars: 0, bands: 0, vignette: 0.6 } });
    this.face = this.sprite(GOOFY, { pos: [0, -1.5, -10], scale: 0.72, depth: 1.5, puff: 0.7, puffMax: 6, outline: '#3b1d0f', seed: 61 });
    // dizzy stars orbiting the head
    this.orbit = new THREE.Group(); this.orbit.position.set(0, 6.5, -10); this.add(this.orbit);
    this.stars = [0, 1, 2, 3].map((i) => this.sprite(i % 2 ? STAR : SPARKLE, { scale: 0.42, depth: 1, puff: 0.5, outline: i % 2 ? '#7a3d00' : null, parent: this.orbit, seed: 62 + i }));
    [[-9, 2, -6, 0.48], [9.2, 3.5, -6, 0.4]].forEach(([x, y, z, s], i) => { const m = this.sprite(DROP, { pos: [x, y, z], scale: s, depth: 1, puff: 0.5, outline: '#0b3a66', seed: 66 + i }); this.prop(m, { t0: 15.48 + i * 0.34, anim: 'pop', s, beat: 0.2 }); });
    this.A = this.lyrics([{ line: 'L6', y: 0, size: 0.27, words: ['PON', 'CARA', 'DE'], maxW: 16, keyDepth: 3 }], { pos: [0, 11.5, 0] });
    this.B = this.lyrics([{ line: 'L6', y: 0, size: 0.41, words: ['TONTO'], keys: ['TONTO'], keyStyle: 'purple', keySize: 0.36, keyAnim: 'slam', keyDepth: 4.5, maxW: 16 }], { pos: [0, -3.5, 5] });
  }
  update(t) {
    this.camPath(t, [
      [14.7, [0, 0, 64], [0, 0.5, 0], -0.5],
      [15.2, [0, 0.5, 36], [0, 0.5, 0], 0.08, 'x'],
      [16.0, [0, 0.5, 35], [0, 0.5, 0], -0.08, 's'],
      [16.12, [0, -0.5, 34], [0, 0, 0], 0.02, 'x'],
      [16.8, [0, -0.5, 33], [0, 0, 0], -0.04, 's'],
    ], { hand: 0.2, seed: 6 });
    this.camera.rotateZ(Math.sin(t * 5.2) * 0.04); // goofy wobble
    super.update(t);
    this.A.update(t, this.beat);
    this.B.update(t, this.beat);
    const bp = this.beat.pulse(t, 8);
    this.bg.u.uCenter.value.set(0.5, 0.5);
    this.bg.u.uRayRot.value = t * 0.9;
    const ka = clamp((t - 14.95) / 0.35);
    const sq = 1 + 0.12 * bp;
    this.face.scale.set(0.72 * easeOutBack(ka, 2) * sq, 0.72 * easeOutBack(ka, 2) / sq, 0.72);
    this.face.rotation.z = Math.sin(t * 6.5) * 0.12;
    this.face.position.y = -1.5 + Math.abs(Math.sin(t * 6.5)) * 0.8;
    this.orbit.rotation.y = t * 4;
    this.stars.forEach((m, i) => { const a = i * Math.PI / 2; m.position.set(Math.cos(a) * 8, Math.sin(t * 6 + i) * 0.6, Math.sin(a) * 4); m.rotation.y = -t * 4; m.rotation.z = t * 3; });
    this.orbit.visible = t > 15.45;
  }
}

// ------------------------------------------------------------------ W7: chalkboard ("te lo quiero enseñar")
function outlineSprite(sp, c) {
  const rows = sp.rows, h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && rows[y][x] && rows[y][x] !== '.';
  const out = rows.map((r, y) => [...r.padEnd(w, '.')].map((ch, x) => (on(x, y) && (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1)) ? 'C' : '.')).join(''));
  return { rows: out, pal: { C: c } };
}

export class Ensenar extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#1a0f0a', mid: '#2b1a10', bottom: '#1a0f0a', stars: 0, bands: 0.05, vignette: 0.75 } });
    // the board (huge thin cube) + wooden frame + chalk tray
    const BW = 28, BH = 47, CY = 1;
    const sm = [{ x: 0, y: CY, z: -3, sx: BW, sy: BH, sz: 1, c: col('#164a37'), g: 0 }];
    const RS = rng(70);
    for (let i = 0; i < 46; i++) sm.push({ x: (RS() - 0.5) * (BW - 3), y: CY + (RS() - 0.5) * (BH - 3), z: -2.45, sx: 1 + RS() * 5, sy: 0.3 + RS() * 1.6, sz: 0.1, c: col(['#1d5a44', '#22604a', '#2a6a53'][i % 3]), g: 0 });
    this.voxels(sm, { seed: 71, edge: 0.0 });
    const fr = [];
    for (const [x, y, sx, sy] of [[0, CY + BH / 2 + 1.2, BW + 4.8, 2.4], [0, CY - BH / 2 - 1.2, BW + 4.8, 2.4], [-(BW / 2 + 1.2), CY, 2.4, BH + 4.8], [BW / 2 + 1.2, CY, 2.4, BH + 4.8]]) fr.push({ x, y, z: -2.2, sx, sy, sz: 2, c: col('#8b5a2b'), g: 0 });
    fr.push({ x: 0, y: CY - BH / 2 - 2.9, z: -1, sx: BW + 3, sy: 1, sz: 4, c: col('#6b4220'), g: 0 });
    // chalk sticks + eraser on the tray
    fr.push({ x: -6, y: CY - BH / 2 - 2.1, z: -0.5, sx: 2.4, sy: 0.6, sz: 0.6, c: col('#f4f7ff'), g: 0.1 });
    fr.push({ x: -2.5, y: CY - BH / 2 - 2.1, z: 0, sx: 2, sy: 0.6, sz: 0.6, c: col('#ff9cc2'), g: 0.1 });
    fr.push({ x: 5, y: CY - BH / 2 - 1.9, z: -0.5, sx: 4, sy: 1.0, sz: 1.6, c: col('#3b2a4f'), g: 0 });
    this.voxels(fr, { seed: 72, edge: 0.5 });
    const chalkW = { c: '#f4f7ff', g: 0.05 }, chalkP = { c: '#ff9cc2', g: 0.1 }, chalkY = { c: '#ffe066', g: 0.1 };
    const draw = (m, t0, s, dur = 0.35) => {
      const u = m.material.uniforms; u.uScatter.value = 0; u.uStagger.value = 10; u.uStagRand.value = 0;
      this.prop(m, { t0, anim: 'assemble', dur, s, bob: 0.05, wob: 0.01, beat: 0.04 });
      return m;
    };
    const doodle = (sp, pos, s, t0, rot = 0) => draw(this.sprite(sp, { pos, depth: 0.4, puff: 0, rot: [0, 0, rot], seed: 73 + Math.floor(t0 * 10) }), t0, s);
    doodle(outlineSprite(SUN, chalkY), [-8.5, 19.5, -2], 0.36, 16.6, 0.1);
    doodle(outlineSprite(HEART, chalkP), [9, 19, -2], 0.28, 16.7, -0.2);
    doodle(outlineSprite(HEART, chalkP), [10.5, 0.5, -2], 0.3, 17.49, 0.15);
    doodle(outlineSprite(STAR, chalkY), [-10.5, 1, -2], 0.4, 18.29, -0.2);
    doodle(outlineSprite(STAR, chalkW), [-10, -19.5, -2], 0.32, 16.7, 0.3);
    draw(this.text('1+1=', { pos: [-2.5, -18.2, -2], top: '#f4f7ff', bottom: '#dfe8ff', depth: 0.4, seed: 79 }), 18.9, 0.3, 0.3);
    doodle(outlineSprite(HEART, chalkP), [5.8, -18.2, -2], 0.28, 19.15, 0);
    draw(this.voxels(Array.from({ length: 32 }, (_, i) => ({ x: -8 + i * 0.5, y: Math.sin(i * 0.7) * 0.25, z: 0, sx: 0.55, sy: 0.35, sz: 0.3, c: col('#ff9cc2'), g: 0.1 })), { pos: [0, -14.6, -1.5], seed: 77 }), 19.32, 1, 0.25);
    // books + apple on the desk in front
    const bk = [];
    [['#ff2e4c', 0, 0], ['#3b82f6', 0.6, 1.7], ['#ffd23f', -0.4, 3.4]].forEach(([c, dx, y]) => {
      bk.push({ x: dx, y, z: 0, sx: 9, sy: 1.6, sz: 5, c: col(c), g: 0.05 });
      bk.push({ x: dx + 0.4, y, z: 0.2, sx: 8.4, sy: 1.1, sz: 4.8, c: col('#fff6e8'), g: 0 });
    });
    this.books = this.voxels(bk, { pos: [10, -27.5, 5], seed: 80, edge: 0.4 });
    this.prop(this.books, { t0: 16.9, anim: 'rise', dur: 0.45, s: 1, bob: 0.05, wob: 0.005, beat: 0.03 });
    this.apple = this.sprite(APPLE, { pos: [10.5, -21, 5], depth: 1.5, puff: 0.6, outline: '#3a0716', seed: 81 });
    this.prop(this.apple, { t0: 17.05, anim: 'drop', dur: 0.5, s: 0.45, beat: 0.1 });
    // chalk dust
    this.dust = new CubeCloud(70, ['#ffffff', '#dfe8ff'], { seed: 82, glow: 0.2 });
    this.add(this.dust.mesh);
    const R = rng(83);
    this.dustR = Array.from({ length: 70 }, () => [R(), R(), R()]);

    const ch = { style: 'chalk', anim: 'type' };
    this.A = this.lyrics([{ line: 'L7', y: 0, size: 0.24, keys: ['JOVEN'], keyStyle: 'chalkP', keySize: 0.4, breakBefore: ['JOVEN'], maxW: 15.5, ...ch }], { pos: [0, 12, 0] });
    this.B = this.lyrics([{ line: 'L7b', y: 0, size: 0.27, keys: ['TODO'], keyStyle: 'chalkY', keySize: 0.42, breakBefore: ['TODO'], maxW: 15.5, ...ch }], { pos: [0, 3.2, 0] });
    this.C = this.lyrics([{ line: 'L7c', y: 0, size: 0.27, keys: ['ENSEÑAR'], keyStyle: 'chalkP', keySize: 0.4, breakBefore: ['ENSEÑAR'], maxW: 15.5, ...ch }], { pos: [0, -5.4, 0] });
  }
  update(t) {
    this.camPath(t, [
      [16.55, [0, 0, 72], [0, 0.5, 0], 0.0],
      [17.25, ...this.frame(this.A, 37, { x: -2.5 }), 0.04, 'io'],
      [17.75, ...this.frame(this.A, 36, { x: -1.2 }), 0.02, 's'],
      [18.0, ...this.frame(this.B, 37, { x: 2.5 }), -0.03, 'q'],
      [18.45, ...this.frame(this.B, 36, { x: 1.2 }), -0.01, 's'],
      [18.75, [0, -9, 44], [0, -9.5, 0], 0.02, 'q'],
      [19.6, [-1, -9.5, 40], [0, -10, 0], -0.02, 's'],
    ], { hand: 0.25, seed: 7 });
    super.update(t);
    this.A.update(t, this.beat, { float: 0.05 });
    this.B.update(t, this.beat, { float: 0.05 });
    this.C.update(t, this.beat, { float: 0.05 });
    for (let i = 0; i < 70; i++) {
      const [a, b, c] = this.dustR[i];
      this.dust.set(i, (a - 0.5) * 26, ((b * 46 + t * (0.5 + c)) % 46) - 22, -1.5 + c * 3, 0.1 + 0.1 * c);
    }
    this.dust.done();
  }
}

// ------------------------------------------------------------------ W8: the bomb (instrumental countdown)
export class Bomba extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 1, rays: 16, rayA: '#14031f', rayB: '#26083a', stars: 0.4, starBright: 1.2, vignette: 0.7 } });
    this.S = 1.0;
    this.bomb = this.sprite(BOMB, { pos: [0, -1, 0], scale: this.S, depth: 2, puff: 0.7, puffMax: 6, outline: '#ffd6f0', seed: 81 });
    this.tip = new THREE.Vector3(11 - 8, 9.5 - 1, 1.5); // spark pixel (11,1) in sprite space
    this.sparks = new CubeCloud(70, ['#ffd23f', '#ffffff', '#ff8a1f'], { seed: 82, glow: 2.2 });
    this.add(this.sparks.mesh);
    this.sR = Array.from({ length: 70 }, (_, i) => { const r = rng(900 + i); return [r(), r(), r(), r()]; });
    this.nums = [['3', '#38e8ff', 20.268], ['2', '#ffd23f', 20.941], ['1', '#ff2e4c', 21.614]].map(([s, c, t0], i) => {
      const m = this.text(s, { top: '#ffffff', bottom: c, outline: '#0b0214', outlineWidth: 1, depth: 4, shine: 0.6, glow: 0.25, seed: 83 + i });
      m.position.set(0, 0, 9); return { m, t0 };
    });
    this.boom = new Burst(420, ['#ffd23f', '#ff8a1f', '#ff2e4c', '#ffffff', '#ff7ab6'], { t0: 22.17, speed: 80, drag: 2.2, gravity: 6, life: 1.4, size: 0.9, origin: new THREE.Vector3(0, 0, 2), flat: 0.9, spin: 10, seed: 85, glow: 1.2 });
    this.add(this.boom.mesh);
    this.ring = new THREE.Group(); this.ring.position.set(0, -1, 0); this.add(this.ring);
    this.minis = Array.from({ length: 8 }, (_, i) => this.sprite(heartColored(['#ff2e6e', '#c084fc'][i % 2], '#5b1036'), { scale: 0.2, depth: 1, puff: 0.5, parent: this.ring, seed: 86 + i }));
  }
  update(t) {
    const prog = clamp((t - 19.6) / (22.25 - 19.6));
    const ang = -0.45 + prog * 0.8;
    const dist = 42 - 12 * easeInCubic(prog);
    const roll = -0.05 + 0.25 * easeInCubic(prog);
    this.camPath(t, [[19.3, [Math.sin(ang) * dist, 1.5, Math.cos(ang) * dist], [0, 0.5, 0], roll]], { hand: 0.3, seed: 8 });
    super.update(t);
    const bp = this.beat.pulse(t, 6);
    this.bg.u.uCenter.value.copy(this.project(new THREE.Vector3(0, -1, 0)).uv);
    this.bg.u.uRayRot.value = t * (0.4 + prog * 1.6);
    this.bg.u.uRayB.value.set('#26083a').lerp(new THREE.Color('#5c0a26'), prog);
    // bomb: grows, wobbles, flashes red on each beat, shakes harder and harder
    const shake = 0.05 + 0.5 * easeInCubic(prog);
    this.bomb.position.set(fbm1(t * 30, 1) * shake, -1 + fbm1(t * 30, 2) * shake, 0);
    const sc = this.S * (1 + 0.25 * easeInCubic(prog)) * (1 + 0.05 * bp);
    this.bomb.scale.setScalar(sc);
    this.bomb.rotation.z = Math.sin(t * 7) * 0.06 * (1 + prog * 2);
    const u = this.bomb.material.uniforms;
    u.uTint.value.set('#ff2e4c'); u.uTintMix.value = 0.55 * bp * prog;
    const ex = clamp((t - 22.17) / 0.35);
    u.uExplode.value = ex * 1.3; u.uExplodeForce.value = 90; u.uForward.value = 1.5; u.uCenter.value.set(0, 0, 0);
    this.boom.update(t);
    // fuse sparks
    const tipW = this.tip.clone().multiplyScalar(sc).add(this.bomb.position);
    this.sparks.mesh.visible = t < 22.2;
    this.sR.forEach(([a, b, c, d], i) => {
      const f = (t * (1.8 + a) + b) % 1;
      const dir = new THREE.Vector3(Math.cos(c * 6.28), 0.5 + d, Math.sin(c * 6.28));
      const sp = 6 + 4 * a;
      this.sparks.set(i, tipW.x + dir.x * sp * f, tipW.y + dir.y * sp * f - 6 * f * f, tipW.z + dir.z * sp * f, 0.35 * (1 - f));
    });
    this.sparks.done();
    // countdown 3-2-1
    this.nums.forEach(({ m, t0 }, i) => {
      const dt = t - t0 + 0.04;
      const next = i < 2 ? this.nums[i + 1].t0 - 0.06 : 22.17;
      m.visible = dt >= 0 && t < next;
      if (!m.visible) return;
      const k = clamp(dt / 0.14);
      m.scale.setScalar(0.9 * (1 + 1.0 * Math.pow(1 - k, 3)) * (1 + 0.08 * Math.exp(-dt * 9) * Math.cos(dt * 45)));
      m.position.z = 9 + 8 * Math.pow(1 - k, 2);
      m.rotation.z = (i - 1) * 0.12;
    });
    this.ring.rotation.z = t * 1.5;
    this.ring.visible = t < 22.2;
    this.minis.forEach((m, i) => { const a = (i / 8) * Math.PI * 2; const r = 14 + 1.5 * Math.sin(t * 3 + i); m.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); m.rotation.z = -t * 1.5; m.scale.setScalar(0.2 * (1 + 0.3 * bp)); });
  }
}
