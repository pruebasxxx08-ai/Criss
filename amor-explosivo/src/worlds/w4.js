// Worlds 13-17: plans at sunset, snow & warmth, traffic light, storm (friends or enemies?), end card.
import * as THREE from 'three';
import { World } from './base.js';
import { PINE, SNOWFLAKE, CHAINSAW, BOMB, CLOUD, SPARKLE, STAR, heartColored, circleSprite, splitSprite } from '../sprites.js';
import { CubeCloud, Burst, Field } from '../particles.js';
import { col } from '../voxel.js';
import { rng, clamp, smooth, easeInCubic, easeOutBack, fbm1, lerp } from '../util.js';

// ------------------------------------------------------------------ W13: plans together (sunset + calendar)
export class Planes extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#24104f', mid: '#ff5f8f', bottom: '#ffb347', midPos: 0.42, stars: 0.12, starBright: 0.8, bands: 0.08, bandCount: 12 } });
    this.sun = this.sprite(circleSprite(12, { c: '#ffcf7a', g: 0.2 }, { hi: { c: '#fff1c4', g: 0.28 }, shade: { c: '#ff9a5a', g: 0.1 } }), { pos: [0, -9, -95], scale: 2.0, depth: 1, puff: 0.5, seed: 161 });
    // sea with sparkling stripes
    const sea = [{ x: 0, y: -22, z: -60, sx: 300, sy: 1, sz: 160, c: col('#5b1f6e'), g: 0.05 }];
    const R = rng(162);
    for (let i = 0; i < 70; i++) sea.push({ x: (R() - 0.5) * 50, y: -21.4, z: -95 + R() * 70, sx: 2 + R() * 4, sy: 0.2, sz: 0.4, c: col(['#ffd23f', '#ff9cc2'][i % 2]), g: 0.7 });
    this.sea = this.voxels(sea, { seed: 163 });
    const cl = { rows: CLOUD.rows, pal: { W: { c: '#ffc2d9', g: 0.08 }, w: '#e07aa8' } };
    this.clouds = [[-24, 16, -70, 1.4, 1.2], [22, 24, -80, 1.7, -0.9], [-8, 33, -85, 1.1, 0.6]].map(([x, y, z, s, v], i) => ({ m: this.sprite(cl, { pos: [x, y, z], scale: s, depth: 1.5, puff: 0.6, seed: 164 + i }), x, v }));
    // calendar page with hearts marking the plans, one per sung word
    const cv = [];
    cv.push({ x: 0, y: 0, z: 0, sx: 15, sy: 15, sz: 0.8, c: col('#fff6ec'), g: 0.05 });
    cv.push({ x: 0, y: 6.3, z: 0.3, sx: 15, sy: 2.6, sz: 1.0, c: col('#ff2e4c'), g: 0.1 });
    for (const x of [-4.5, 4.5]) cv.push({ x, y: 7.9, z: 0.5, sx: 0.8, sy: 2, sz: 0.8, c: col('#5b6275'), g: 0 });
    this.cells = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const x = -6 + c * 2.4, y = 3.3 - r * 2.6; cv.push({ x, y, z: 0.45, sx: 1.6, sy: 1.6, sz: 0.2, c: col('#e6dcf0'), g: 0 }); this.cells.push([x, y]); }
    this.cal = this.voxels(cv, { pos: [0, -8.5, -8], seed: 165, edge: 0.35 });
    this.cal.rotation.set(-0.22, 0.28, 0.06);
    this.prop(this.cal, { t0: 33.1, anim: 'rise', dur: 0.4, s: 0.8, bob: 0.25, wob: 0.03, beat: 0.03 });
    const marks = [[1, 1, 33.175], [4, 0, 33.495], [2, 2, 33.755], [5, 3, 34.275], [0, 3, 34.0]];
    this.marks = marks.map(([c, r, t0], i) => {
      const [x, y] = this.cells[r * 6 + c];
      const m = this.sprite(heartColored(['#ff2e6e', '#c084fc'][i % 2], '#5b1036'), { scale: 0.13, depth: 1, puff: 0.5, seed: 166 + i });
      m.position.set(x, y, 0.9); this.cal.add(m);
      this.prop(m, { t0, anim: 'pop', s: 0.13, beat: 0.2, bob: 0 });
      return m;
    });
    // sparkles around the words
    [[-9, 13, -2], [9.5, 9, -2], [-9.5, 2, -2], [9, -1, -3]].forEach(([x, y, z], i) => {
      const m = this.sprite(i % 2 ? STAR : SPARKLE, { pos: [x, y, z], depth: 1, puff: 0.5, outline: i % 2 ? '#7a3d00' : null, seed: 175 + i });
      this.prop(m, { t0: 33.2 + i * 0.25, anim: 'pop', s: 0.3, spin: 1.2 * (i % 2 ? 1 : -1), beat: 0.3 });
    });
    this.birds = new CubeCloud(30, ['#2a0f3a'], { seed: 172, glow: 0 }); this.add(this.birds.mesh);
    this.A = this.stack('L10', [
      { words: ['QUIERO'], size: 0.27, style: 'white' },
      { words: ['HACER'], size: 0.27, style: 'white' },
      { words: ['PLANES'], size: 0.34, key: true, style: 'gold', anim: 'pop' },
      { words: ['CONTIGO'], size: 0.34, key: true, style: 'gold', anim: 'slam' },
    ], { pos: [0, 12, 0] });
  }
  update(t) {
    this.camPath(t, [
      [32.9, [6, -1, 50], [0, 5, 0], -0.12],
      [33.35, ...this.frame(this.A, 38, { x: 2.5 }), -0.04, 'x'],
      [34.75, ...this.frame(this.A, 35, { x: -2 }), 0.04, 's'],
    ], { hand: 0.3, seed: 13 });
    super.update(t);
    this.A.update(t, this.beat);
    for (const c of this.clouds) c.m.position.x = c.x + t * c.v;
    this.sun.scale.setScalar(2.0 * (1 + 0.03 * this.beat.pulse(t, 6)));
    for (let i = 0; i < 30; i++) {
      const g = Math.floor(i / 3), k = i % 3;
      const bx = -40 + ((t - 33) * 9 + g * 13) % 80, by = 18 + (g % 4) * 4 + Math.sin(g) * 2;
      const flap = Math.sin(t * 14 + g) * 0.5;
      this.birds.set(i, bx + (k - 1) * 0.9, by + (k === 1 ? 0 : flap), -50 - g * 2, 0.6, 0, 0, (k - 1) * flap);
    }
    this.birds.done();
  }
}

// ------------------------------------------------------------------ W14: cold snow -> warm hug
export class Frio extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#030a1e', mid: '#0e2a57', bottom: '#6fa8dc', midPos: 0.38, stars: 0.45, starBright: 1.2, bands: 0.07 }, fog: ['#4a78b0', 45, 170] });
    const R = rng(181);
    this.voxels([{ x: 0, y: -17, z: -60, sx: 300, sy: 2, sz: 220, c: col('#e8f4ff'), g: 0.06 }], { seed: 182 });
    this.pines = [];
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (11 + R() * 30), z = -10 - R() * 90, s = 0.9 + R() * 0.9;
      this.pines.push(this.sprite(PINE, { pos: [x, -16 + 7.5 * s, z], scale: s, depth: 2, puff: 0.6, puffMax: 5, seed: 183 + i }));
    }
    this.snow = new Field(420, ['#ffffff', '#e3f2ff', '#cfe8ff'], { box: [80, 70, 60], center: new THREE.Vector3(0, 2, -15), vel: -6, sway: 1.5, size: 0.32, spin: 2, seed: 200, glow: 0.35 });
    this.add(this.snow.mesh);
    this.flakes = [[-10.5, 17, -4, 0.36], [10.5, 15, -6, 0.32], [-10.5, 1, -3, 0.3], [10.5, 3, -5, 0.34]].map(([x, y, z, s], i) => {
      const m = this.sprite(SNOWFLAKE, { pos: [x, y, z], scale: s, depth: 0.8, puff: 0.3, seed: 201 + i });
      this.prop(m, { t0: 35.5 + i * 0.05, anim: 'pop', s, spin: 0.8, beat: 0.15, t1: 37.6, exit: 'shrink' });
      return m;
    });
    // the couple (icy hearts that warm up when they hug)
    this.h1 = this.sprite(heartColored('#9fdcff', '#3b82f6', '#ffffff'), { scale: 0.4, depth: 1.5, puff: 0.6, outline: '#0b1a33', seed: 210 });
    this.h2 = this.sprite(heartColored('#c7d2fe', '#6366f1', '#ffffff'), { scale: 0.4, depth: 1.5, puff: 0.6, outline: '#0b1a33', seed: 211 });
    this.hy = -2.2;
    this.warmRing = new Burst(160, ['#ffb347', '#ff7ab6', '#ffd23f', '#ffffff'], { t0: 37.66, speed: 30, drag: 2.6, gravity: -2, life: 1.2, size: 0.5, origin: new THREE.Vector3(0, this.hy, -2), flat: 0.2, ring: 1, seed: 212, glow: 0.9 });
    this.add(this.warmRing.mesh);
    const pos = [0, 12, 0];
    this.A = this.stack('L11', [
      { words: ['Y', 'SI'], size: 0.3 },
      { words: ['TENEMOS'], size: 0.28 },
      { words: ['FRÍO'], size: 0.48, key: true, style: 'ice', anim: 'slam', depth: 4 },
    ], { pos });
    this.B = this.stack('L11b', [
      { words: ['PUES', 'USAMOS'], size: 0.2 },
      { words: ['NUESTROS'], size: 0.26 },
      { words: ['CUERPOS'], size: 0.3, key: true, style: 'warm', anim: 'pop' },
    ], { pos });
    this.C = this.stack('L11c', [
      { words: ['COMO'], size: 0.3 },
      { words: ['ABRIGO'], size: 0.34, key: true, style: 'warm', anim: 'slam', depth: 4.2 },
    ], { pos });
  }
  update(t) {
    this.camPath(t, [
      [34.55, [0, 30, 52], [0, 6, 0], 0.15],
      [35.05, ...this.frame(this.A, 37, { x: -2 }), 0.02, 'x'],
      [35.75, ...this.frame(this.A, 35, { x: 1.5 }), -0.02, 's'],
      [35.95, ...this.frame(this.B, 35), 0.0, 'q'],
      [37.25, ...this.frame(this.B, 33, { x: 2 }), -0.03, 's'],
      [37.45, ...this.frame(this.C, 34), 0.0, 'q'],
      [37.75, ...this.frame(this.C, 30, {}), 0.0, 'x'],
      [38.3, ...this.frame(this.C, 29, { x: -1 }), 0.03, 's'],
    ], { hand: 0.25, seed: 14 });
    super.update(t);
    // the three lines replace each other in the same spot
    this.A.update(t, this.beat, { exitAt: 35.78, exitStyle: 'explode', exitDur: 0.5, force: 25, forward: 1, jitter: t > 35.45 ? 0.22 : 0 });
    this.B.update(t, this.beat, { exitAt: 37.28, exitStyle: 'shrink' });
    this.C.update(t, this.beat);
    this.B.group.visible = t > 35.7; this.C.group.visible = t > 37.2;
    // the hearts: shiver apart, get closer, hug and warm up
    const close = smooth(35.8, 37.6, t);
    const hug = smooth(37.55, 37.75, t);
    const shiver = (1 - hug) * 0.25;
    const gap = lerp(6.5, 2.6, close) - hug * 0.9;
    this.h1.position.set(-gap + fbm1(t * 40, 1) * shiver, this.hy + fbm1(t * 40, 2) * shiver, -2);
    this.h2.position.set(gap + fbm1(t * 40, 3) * shiver, this.hy + fbm1(t * 40, 4) * shiver, -2);
    this.h1.rotation.z = -0.25 * hug; this.h2.rotation.z = 0.25 * hug;
    const bp = this.beat.pulse(t, 7);
    for (const [h, c] of [[this.h1, '#ff7a3d'], [this.h2, '#ff3d7f']]) {
      const u = h.material.uniforms; u.uTint.value.set(c); u.uTintMix.value = 0.85 * hug; u.uGlowAdd.value = 0.3 * hug + 0.15 * bp * hug;
      h.scale.setScalar(0.4 * (1 + 0.08 * bp * hug));
    }
    this.warmRing.update(t);
    // the whole world warms up
    this.bg.u.uC2.value.set('#6fa8dc').lerp(new THREE.Color('#ffb36b'), hug);
    this.bg.u.uC1.value.set('#0e2a57').lerp(new THREE.Color('#5a1f63'), hug);
    this.snow.update(t);
  }
}

// ------------------------------------------------------------------ W15: traffic light («PARA» red / SIGO green)
export class Semaforo extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#05040c', mid: '#16122a', bottom: '#2e1150', midPos: 0.4, stars: 0.35, starBright: 1.0, bands: 0.06 } });
    const v = [];
    v.push({ x: 0, y: 0, z: 0, sx: 9, sy: 25, sz: 5, c: col('#1d2230'), g: 0 });
    v.push({ x: 0, y: 0, z: -0.4, sx: 10.4, sy: 26.4, sz: 4.4, c: col('#ffd23f'), g: 0.05 });
    for (const y of [8, 0, -8]) { v.push({ x: 0, y: y + 3.3, z: 3.3, sx: 8, sy: 0.7, sz: 3, c: col('#12151f'), g: 0 }); }
    v.push({ x: 0, y: -26, z: -1, sx: 1.6, sy: 28, sz: 1.6, c: col('#3a3f52'), g: 0 });
    this.housing = this.voxels(v, { pos: [0, 2, -14], seed: 221, edge: 0.45 });
    this.lights = [['#ff2e4c', 8], ['#ffd23f', 0], ['#3ddc84', -8]].map(([c, y], i) => {
      const m = this.sprite(circleSprite(3, { c, g: 1.0 }, { hi: { c: '#ffffff', g: 1.3 } }), { scale: 1, depth: 1, puff: 0.5, seed: 222 + i });
      m.position.set(0, y, 2.6); this.housing.add(m); return m;
    });
    this.rays = new CubeCloud(90, ['#ffffff'], { seed: 226, glow: 1.4 }); this.add(this.rays.mesh);
    // glowing puddles / city lights far below
    const R = rng(227);
    const pv = [];
    for (let i = 0; i < 46; i++) pv.push({ x: (R() - 0.5) * 90, y: -40, z: -20 - R() * 70, sx: 2 + R() * 6, sy: 0.15, sz: 0.6 + R(), c: col(['#ff2e4c', '#3ddc84', '#ffd23f', '#c084fc'][i % 4]), g: 0.8 });
    pv.push({ x: 0, y: -40.7, z: -40, sx: 300, sy: 1, sz: 200, c: col('#0d0b18'), g: 0 });
    this.voxels(pv, { seed: 228 });
    // floating sparkles framing both lines
    [[-9.5, 27, -3], [9.5, 23, -3], [-9.5, -12, -3], [9.5, -17, -3]].forEach(([x, y, z], i) => {
      const m = this.sprite(i % 2 ? STAR : SPARKLE, { pos: [x, y, z], depth: 1, puff: 0.5, outline: i % 2 ? '#7a3d00' : null, seed: 229 + i });
      this.prop(m, { t0: 38.3 + (i > 1 ? 1.2 : 0) + i * 0.06, anim: 'pop', s: 0.28, spin: 1.3 * (i % 2 ? 1 : -1), beat: 0.3 });
    });
    this.A = this.stack('L12', [
      { words: ['QUE', 'NO', 'ME'], size: 0.24 },
      { words: ['DIGAS'], size: 0.3 },
      { words: ['«PARA»'], size: 0.34, key: true, style: 'red', anim: 'slam', depth: 4 },
    ], { pos: [0, 27, 0] });
    this.B = this.stack('L12b', [
      { words: ['CUANDO', 'TE'], size: 0.22 },
      { words: ['PREGUNTE', 'SI'], size: 0.2 },
      { words: ['SIGO'], size: 0.48, key: true, style: 'green', anim: 'slam', depth: 4.2 },
    ], { pos: [0, -10, 0] });
  }
  update(t) {
    this.camPath(t, [
      [38.1, [-8, 34, 48], [0, 22, 0], 0.12],
      [38.45, ...this.frame(this.A, 36.5, { x: -2 }), 0.04, 'x'],
      [39.12, ...this.frame(this.A, 35, { x: 1.5 }), 0.02, 's'],
      [39.25, ...this.frame(this.A, 32, {}), 0.0, 'x'],
      [39.45, ...this.frame(this.B, 36, { x: 2 }), -0.08, 'q'],
      [40.3, ...this.frame(this.B, 34.5, { x: -1 }), -0.02, 's'],
      [40.42, ...this.frame(this.B, 32, {}), 0.0, 'x'],
      [40.9, ...this.frame(this.B, 31, {}), 0.03, 's'],
    ], { hand: 0.25, seed: 15 });
    super.update(t);
    this.A.update(t, this.beat);
    this.B.update(t, this.beat);
    // light states: red from «PARA», yellow blinks while asking, green on SIGO
    const on = [t > 39.1 && t < 39.95, t > 39.95 && t < 40.33 && Math.sin(t * 30) > 0, t > 40.33];
    this.lights.forEach((m, i) => {
      const u = m.material.uniforms;
      u.uTint.value.set('#151820'); u.uTintMix.value = on[i] ? 0 : 0.82; u.uGlowAdd.value = on[i] ? 0.5 + 0.4 * this.beat.pulse(t, 6) : 0;
      m.scale.setScalar(on[i] ? 1 + 0.06 * this.beat.pulse(t, 8) : 1);
    });
    // light rays bursting from the active lamp
    const idx = on[0] ? 0 : on[2] ? 2 : -1;
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2, f = (t * 1.5 + (i * 0.37) % 1) % 1;
      const r = 5 + f * 16;
      const y0 = 2 + (idx === 0 ? 8 : -8);
      this.rays.set(i, Math.cos(a) * r, y0 + Math.sin(a) * r, -10, idx < 0 ? 0 : 0.35 * (1 - f), 0, 0, a, 2.2, 0.6, 0.6);
    }
    this.rays.mesh.material.uniforms.uTint.value.set(idx === 0 ? '#ff2e4c' : '#3ddc84'); this.rays.mesh.material.uniforms.uTintMix.value = 0.8;
    this.rays.done();
    // the street below glows with the active light
    this.bg.u.uC2.value.set('#2e1150').lerp(new THREE.Color(idx === 0 ? '#5a0f24' : '#0f4a2c'), idx < 0 ? 0 : 0.7);
  }
}

// ------------------------------------------------------------------ W16: storm — friends or enemies?
export class Enemigos extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#05030f', mid: '#1b0d3a', bottom: '#3a1259', midPos: 0.42, stars: 0.18, starBright: 0.9, bands: 0.07, vignette: 0.7 } });
    this.moon = this.sprite(circleSprite(9, { c: '#e9e4ff', g: 0.22 }, { shade: { c: '#a79fd6', g: 0.1 }, craters: [[-3, -2, 1.6], [2.5, 3, 1.3], [3, -3.5, 1.0]], crater: { c: '#c4bdec', g: 0.15 } }), { pos: [-10, 19, -80], scale: 1.3, depth: 1, puff: 0.6, seed: 230 });
    this.rain = new Field(380, ['#7da7ff', '#b9ccff'], { box: [80, 80, 70], center: new THREE.Vector3(0, 6, -20), vel: -60, size: 0.18, stretch: 10, seed: 231, glow: 0.45 });
    this.add(this.rain.mesh);
    const cl = { rows: CLOUD.rows, pal: { W: '#3d3560', w: '#262043' } };
    this.clouds = [[-24, 30, -50, 2.2, 1.0], [20, 34, -58, 2.6, -0.8], [0, 42, -75, 3, 0.5], [-6, 22, -66, 1.8, -0.6]].map(([x, y, z, s, v], i) => ({ m: this.sprite(cl, { pos: [x, y, z], scale: s, depth: 2, puff: 0.6, seed: 232 + i }), x, v }));
    // the rivals: Denji's chainsaw vs Reze's bomb
    this.ry = 1.2;
    this.saw = this.sprite(CHAINSAW, { pos: [-6.4, this.ry, -2], depth: 1.5, puff: 0.5, outline: '#1a0b00', rot: [0, 0, 0.15], seed: 236 });
    this.bomb = this.sprite(BOMB, { pos: [6.4, this.ry + 0.3, -2], depth: 1.5, puff: 0.6, outline: '#05010a', seed: 237 });
    this.prop(this.saw, { t0: 40.9, anim: 'fly', from: [-40, this.ry, -2], dur: 0.45, s: 0.28, bob: 0.2, wob: 0.05, beat: 0.08 });
    this.prop(this.bomb, { t0: 41.25, anim: 'fly', from: [40, this.ry + 0.3, -2], dur: 0.45, s: 0.34, bob: 0.2, wob: 0.05, beat: 0.08 });
    const [L, Rh] = splitSprite(heartColored('#ff3d7f', '#9d174d'), 7);
    this.hG = new THREE.Group(); this.hG.position.set(0, this.ry + 0.4, -3); this.add(this.hG);
    this.hl = this.sprite(L, { scale: 0.34, depth: 1.5, puff: 0.6, outline: '#2a0418', parent: this.hG, seed: 238 });
    this.hr = this.sprite(Rh, { scale: 0.34, depth: 1.5, puff: 0.6, outline: '#2a0418', parent: this.hG, seed: 239 });
    this.sparks = new Burst(120, ['#ffd23f', '#ffffff', '#ff8a1f'], { t0: 43.06, speed: 26, drag: 3, gravity: 10, life: 0.8, size: 0.35, origin: new THREE.Vector3(0, this.ry + 0.4, -1), flat: 0.5, spin: 14, seed: 242, glow: 1.0 });
    this.add(this.sparks.mesh);
    const boltPts = [[0, 0], [1, -1], [0, -2], [1, -3], [2, -4], [1, -5], [2, -6], [3, -7], [2, -8], [3, -9], [4, -10]];
    this.bolts = [[-14, 46, -45, 1], [12, 48, -50, -1]].map(([x, y, z, sgn], i) => this.voxels(boltPts.map(([bx, by]) => ({ x: sgn * bx * 1.6, y: by * 2.4, z: 0, sx: 1.6, sy: 2.6, sz: 1, c: col('#e8f0ff'), g: 2.0 })), { pos: [x, y, z], seed: 240 + i * 5 }));
    this.boltT = [[41.59, 0.08, 0], [42.955, 0.12, 0], [43.055, 0.1, 1], [43.2, 0.08, 0]];
    this.final = new Burst(500, ['#ffffff', '#ff3d7f', '#ffd23f', '#c084fc', '#38e8ff'], { t0: 43.82, speed: 80, drag: 1.8, gravity: 0, life: 1.0, size: 1.0, origin: new THREE.Vector3(0, 6, 4), flat: 1, spin: 12, seed: 241, glow: 1.2 });
    this.add(this.final.mesh);
    const pos = [0, 14, 0];
    this.A = this.stack('L13', [
      { words: ['QUE', 'NO'], size: 0.3 },
      { words: ['SEPAN'], size: 0.3 },
      { words: ['SI', 'SOMOS'], size: 0.26 },
    ], { pos });
    this.B = this.stack('L13b', [
      { words: ['MÁS', 'QUE'], size: 0.28 },
      { words: ['AMIGOS'], size: 0.34, key: true, style: 'rezeKey', anim: 'pop' },
    ], { pos });
    this.C = this.stack('L13c', [
      { words: ['¿O'], size: 0.26 },
      { words: ['ENEMIGOS?'], size: 0.3, key: true, style: 'red', anim: 'slam', depth: 4.2 },
    ], { pos });
  }
  update(t) {
    const up = { up: 0.1 };
    this.camPath(t, [
      [40.6, [0, -10, 48], [0, 8, 0], -0.1],
      [41.05, ...this.frame(this.A, 37, { ...up, x: -2 }), -0.03, 'x'],
      [41.95, ...this.frame(this.A, 35, { ...up, x: 2 }), 0.03, 's'],
      [42.1, ...this.frame(this.B, 35, up), 0.0, 'q'],
      [42.85, ...this.frame(this.B, 33.5, { ...up, x: -1.5 }), -0.02, 's'],
      [43.0, ...this.frame(this.C, 34, up), 0.05, 'x'],
      [43.9, ...this.frame(this.C, 31, { ...up }), -0.05, 's'],
    ], { hand: 0.3, seed: 16 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 42.0, exitStyle: 'drop' });
    this.B.update(t, this.beat, { exitAt: 42.88, exitStyle: 'explode', exitDur: 0.4, force: 35 });
    this.C.update(t, this.beat, { jitter: t > 43.0 ? 0.3 : 0, exitAt: 43.8, exitStyle: 'explode', exitDur: 0.4, force: 60, forward: 2 });
    this.A.group.visible = t < 42.6; this.B.group.visible = t > 41.98 && t < 43.4; this.C.group.visible = t > 42.8;
    this.rain.update(t);
    for (const c of this.clouds) c.m.position.x = c.x + (t - 41) * c.v;
    // heart between them: appears on AMIGOS, cracks on ENEMIGOS
    const show = clamp((t - 42.42) / 0.3), crack = smooth(43.0, 43.25, t);
    this.hG.visible = t > 42.42;
    this.hG.scale.setScalar(Math.max(1e-4, easeOutBack(show, 2.5) * (1 + 0.1 * this.beat.pulse(t, 7))));
    this.hl.position.set(-crack * 2.2, -crack, 0); this.hl.rotation.z = crack * 0.5;
    this.hr.position.set(crack * 2.2, -crack * 1.3, 0); this.hr.rotation.z = -crack * 0.6;
    this.sparks.update(t);
    // the two rivals lunge at each other on ENEMIGOS, then recoil
    const lunge = smooth(42.98, 43.08, t) * (1 - 0.6 * smooth(43.2, 43.5, t));
    this.saw.position.x += lunge * 2.2; this.bomb.position.x -= lunge * 2.2;
    this.saw.rotation.z += Math.sin(t * 50) * 0.06 * smooth(42.9, 43.0, t);
    // lightning
    let flash = 0;
    this.bolts.forEach((b) => { b.visible = false; });
    for (const [t0, dur, which] of this.boltT) {
      if (t >= t0 && t < t0 + dur) { this.bolts[which].visible = true; flash = Math.max(flash, 0.4 * (1 - (t - t0) / dur)); }
    }
    this.bg.u.uFlash.value = flash; this.bg.u.uFlashCol.value.set('#c9d6ff');
    this.final.update(t);
  }
}

// ------------------------------------------------------------------ W17: end card
export class Final extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 1, rays: 24, rayA: '#2b0d52', rayB: '#3d1470', stars: 0.5, starBright: 1.3, vignette: 0.8 } });
    const t0 = 43.9;
    const mk = (s, o, pos, size, i) => {
      const m = this.text(s, { ...o, depth: 4, seed: 250 + i });
      m.position.set(...pos);
      this.prop(m, { t0: t0 + i * 0.12, anim: 'pop', dur: 0.35, s: size, bob: 0.15, wob: 0.02, beat: 0.05 });
      return m;
    };
    mk('AMOR', { top: '#ffe0f2', bottom: '#ff3d7f', outline: '#2a0522', outlineWidth: 1, shine: 0.6, glow: 0.1 }, [0, 7, 0], 0.45, 0);
    mk('EXPLOSIVO', { top: '#fff1c1', bottom: '#ff6a2b', outline: '#2a0a00', outlineWidth: 1, shine: 0.6, glow: 0.1 }, [0, 1.4, 0], 0.2, 1);
    const credit = this.text('MEGAR FT. NYAKO', { top: '#ffffff', bottom: '#d8c7ff', outline: '#14051f', depth: 1.5, seed: 260 });
    credit.position.set(0, -3.4, 0);
    this.prop(credit, { t0: t0 + 0.3, anim: 'pop', s: 0.105, bob: 0.08, wob: 0, beat: 0.02 });
    const heart = this.sprite(heartColored('#ff2e6e', '#9d174d'), { pos: [0, 13, -2], depth: 1.5, puff: 0.7, outline: '#2a0418', seed: 261 });
    this.prop(heart, { t0: t0 + 0.05, anim: 'spin', s: 0.4, beat: 0.15, bob: 0.4 });
    this.confetti = new Burst(260, ['#ffd23f', '#ff2e6e', '#3ddc84', '#38e8ff', '#ffffff', '#c084fc'], { t0: 43.88, speed: 40, drag: 1.6, gravity: 14, life: 2.0, size: 0.55, origin: new THREE.Vector3(0, 5, -10), flat: 0.6, spin: 10, seed: 262, glow: 0.35 });
    this.add(this.confetti.mesh);
  }
  update(t) {
    const tt = t - 43.871;
    this.look(0, 5, 36 + 6 * Math.exp(-tt * 4) - tt * 2, 0, 4.8, 0, Math.sin(tt * 2) * 0.03);
    super.update(t);
    this.bg.u.uRayRot.value = t * 0.4;
    this.bg.u.uCenter.value.set(0.5, 0.58);
    this.confetti.update(t);
  }
}
