// Worlds 1-4: Denji's verse. Moon -> sunny happiness -> city at night -> red alarm.
import * as THREE from 'three';
import { World, setU, buildCity } from './base.js';
import { LIPS, SUN, CLOUD, MOUSE, heartColored, circleSprite, splitSprite, SPARKLE } from '../sprites.js';
import { CubeCloud, Burst } from '../particles.js';
import { col } from '../voxel.js';
import { rng, clamp, smooth } from '../util.js';

const tint = (sp, map) => ({ rows: sp.rows, pal: Object.fromEntries(Object.entries(sp.pal).map(([k, v]) => [k, map[k] ?? v])) });

// ------------------------------------------------------------------ W1: the moon
export class Luna extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#06021f', mid: '#22104d', bottom: '#5c1a6c', midPos: 0.42, stars: 0.6, starBright: 1.5, bands: 0.06, bandCount: 10 } });
    this.moonPos = new THREE.Vector3(0, 50, -130);
    this.moonR = 14 * 1.75;
    const moon = circleSprite(14, { c: '#ffeab0', g: 0.16 }, {
      hi: { c: '#fff8e0', g: 0.3 }, shade: { c: '#e0b86e', g: 0.08 }, crater: { c: '#e3c27f', g: 0.06 },
      craters: [[-5, -4, 2.6], [5, 3, 3.3], [-2, 7, 1.9], [4, -8, 1.7], [-8, 4, 1.5], [8, -3, 1.2]],
    });
    this.moon = this.sprite(moon, { pos: this.moonPos.toArray(), scale: 1.75, depth: 1, puff: 0.7, puffMax: 6, seed: 5 });
    // purple clouds drifting in front of the moon
    const cl = tint(CLOUD, { W: { c: '#d7c6ff', g: 0.05 }, w: '#9b82e6' });
    this.clouds = [[-24, 34, -95, 1.5, 1.4], [22, 48, -105, 1.7, -1.1], [-14, 8, -45, 0.9, 0.9], [18, 20, -60, 1.0, -0.7]].map(([x, y, z, s, v], i) =>
      ({ m: this.sprite(cl, { pos: [x, y, z], scale: s, depth: 1.5, puff: 0.6, seed: 30 + i }), x, v }));
    // kiss + heart next to the first line
    this.lips = this.sprite(LIPS, { pos: [5.6, -0.3, 1], scale: 0.34, depth: 1.2, puff: 0.6, outline: '#3a0716', seed: 8 });
    this.prop(this.lips, { t0: 1.1, anim: 'spin', s: 0.34, beat: 0.18, bob: 0.3 });
    const smallHeart = this.sprite(heartColored('#ff5fa2', '#c2185b'), { pos: [-5.8, -0.2, 1], scale: 0.2, depth: 1, puff: 0.6, outline: '#3a0716', seed: 9 });
    this.prop(smallHeart, { t0: 0.36, anim: 'pop', s: 0.2, beat: 0.2 });
    // question marks around CURIOSIDAD
    const qs = [[-7.2, 20.5, -14, 0.3, -0.3], [7.4, 21.2, -15, 0.26, 0.35], [-7.6, 11.2, -13, 0.2, 0.2]];
    qs.forEach(([x, y, z, s, r], i) => {
      const q = this.text('?', { pos: [x, y, z], top: '#ffffff', bottom: i % 2 ? '#ffd23f' : '#ff7ab6', outline: '#1b0a2a', depth: 2.5, shine: 0.5, glow: 0.1, rot: [0, 0, r], seed: 40 + i });
      this.prop(q, { t0: 2.19 + i * 0.07, anim: 'pop', s, beat: 0.2, wob: 0.2 });
    });
    // rising pixel hearts
    const R = rng(11);
    this.hearts = [];
    for (let i = 0; i < 10; i++) {
      const c = ['#ff5fa2', '#ff2e6e', '#c084fc', '#ff9cc2'][i % 4];
      const m = this.sprite(heartColored(c, '#7a1040'), { pos: [(R() < 0.5 ? -1 : 1) * (7 + R() * 14), -34 + R() * 30, -14 - R() * 40], scale: 0.16 + R() * 0.16, depth: 1, puff: 0.6, seed: 60 + i });
      this.hearts.push({ m, sp: 2 + R() * 3, ph: R() * 6.28, x: m.position.x, y0: m.position.y });
    }
    // sparkles near the moon
    this.spark = new CubeCloud(70, ['#ffffff', '#fff3b0', '#ffd6f0'], { seed: 12, glow: 1.6 });
    this.add(this.spark.mesh);
    this.sparkR = Array.from({ length: 70 }, () => [(R() - 0.5) * 80, (R() - 0.2) * 80, -40 - R() * 90, R() * 6.28, 0.25 + R() * 0.4]);

    this.A = this.lyrics([{ line: 'L1', y: 0, size: 0.19, keys: ['BESARTE?'], keyStyle: 'reze', keySize: 0.4, breakBefore: ['BESARTE?'], maxW: 15.6, keyDepth: 3.5 }], { pos: [0, -3, 0] });
    this.B = this.lyrics([{ line: 'L1b', y: 0, size: 0.24, keys: ['CURIOSIDAD'], keyStyle: 'reze', keySize: 0.4, breakBefore: ['CURIOSIDAD'], maxW: 15.6, keyDepth: 3.5 }], { pos: [0, 17, -16] });
  }
  portal(t) { return this.project(this.moonPos, this.moonR); }
  update(t) {
    this.camPath(t, [
      [0.0, [0, -18, 84], [0, -6, 0], 0.32],
      [0.5, ...this.frame(this.A, 38, { y: -1.5 }), 0, 'x'],
      [1.62, ...this.frame(this.A, 35, { x: 1.6, y: -1.5 }), -0.05, 's'],
      [1.95, ...this.frame(this.B, 37, { y: -2 }), 0.03, 'q'],
      [2.25, ...this.frame(this.B, 35, { x: -0.4, y: -2 }), 0, 's'],
      [2.8, [0, 41, -92], [0, 50, -130], 0.3, 'i'],
    ], { hand: 0.3 });
    super.update(t);
    this.A.update(t, this.beat);
    this.B.update(t, this.beat);
    this.moon.rotation.z = Math.sin(t * 0.6) * 0.05;
    for (const c of this.clouds) c.m.position.x = c.x + t * c.v;
    for (const h of this.hearts) { h.m.position.y = h.y0 + t * h.sp; h.m.position.x = h.x + Math.sin(t * 2 + h.ph) * 0.8; h.m.rotation.z = Math.sin(t * 3 + h.ph) * 0.25; }
    this.sparkR.forEach(([x, y, z, ph, s], i) => { const tw = Math.max(0, Math.sin(t * 3 + ph * 3)); this.spark.set(i, x, y, z, s * tw, t, t * 1.3, 0); });
    this.spark.done();
  }
}

// ------------------------------------------------------------------ W2: happiness
export class Felicidad extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 1, rays: 18, rayA: '#ff86bd', rayB: '#ff5fa2', stars: 0, bands: 0, vignette: 0.55 } });
    this.sunPos = new THREE.Vector3(0, 17, -34);
    this.sunG = new THREE.Group(); this.sunG.position.copy(this.sunPos); this.add(this.sunG);
    this.sun = this.sprite(SUN, { scale: 1.05, depth: 1.5, puff: 0.6, outline: '#c2410c', parent: this.sunG, seed: 3 });
    const rays = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      for (let k = 0; k < 3; k++) { const r = 12 + k * 1.6; rays.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: 0, sx: 1.2, sy: 1.2, sz: 1, c: col(k ? '#ffd23f' : '#fff3a0'), g: 0.6 }); }
    }
    this.rays = this.voxels(rays, { parent: this.sunG, seed: 4 });
    // clouds at 3 depths
    const R = rng(21);
    this.clouds = [];
    for (let i = 0; i < 7; i++) {
      const m = this.sprite(CLOUD, { pos: [(R() - 0.5) * 70, -24 + R() * 54, -24 - R() * 50], scale: 0.7 + R() * 0.8, depth: 1.5, puff: 0.7, seed: 70 + i });
      this.clouds.push({ m, x: m.position.x, v: (R() - 0.5) * 5 });
    }
    // heart balloons floating up (kept to the sides, behind the text)
    this.balloons = [];
    const bc = [['#ff2e6e', '#a3123a'], ['#ffd23f', '#d9480f'], ['#8b5cf6', '#4c1d95'], ['#ffffff', '#ff9cc2'], ['#3ddc84', '#1f8a4c']];
    for (let i = 0; i < 9; i++) {
      const [a, b] = bc[i % bc.length];
      const m = this.sprite(heartColored(a, b), { pos: [(i % 2 ? -1 : 1) * (10 + R() * 12), -44 + R() * 22, -18 - R() * 26], scale: 0.3 + R() * 0.2, depth: 1.2, puff: 0.6, outline: '#3b0a24', seed: 80 + i });
      this.voxels(Array.from({ length: 8 }, (_, k) => ({ x: (k % 2) * 0.3, y: -7.5 - k, z: 0, sx: 0.35, sy: 1, sz: 0.35, c: col('#ffffff'), g: 0.1 })), { parent: m, seed: 90 + i });
      this.balloons.push({ m, x: m.position.x, y0: m.position.y, sp: 5 + R() * 4, ph: R() * 6.28 });
    }
    this.confetti = new Burst(300, ['#ffd23f', '#ff2e6e', '#3ddc84', '#38e8ff', '#ffffff', '#c084fc'], { t0: 4.9, speed: 46, drag: 2.0, gravity: 16, life: 1.9, size: 0.6, origin: new THREE.Vector3(0, -20, -18), flat: 0.25, spin: 10, seed: 23, glow: 0.2 });
    this.add(this.confetti.mesh);

    this.A = this.lyrics([{ line: 'L2', y: 0, size: 0.18, keys: ['HACERLO'], keySize: 0.4, breakBefore: ['HACERLO'], maxW: 15.8, keyDepth: 3.5 }], { pos: [0, 0, 0] });
    this.B = this.lyrics([{ line: 'L2b', y: 0, size: 0.2, keys: ['FELICIDAD?'], keyStyle: 'gold', keySize: 0.4, breakBefore: ['SIENTO', 'FELICIDAD?'], maxW: 15.6, keyAnim: 'slam', keyDepth: 3.5 }], { pos: [0, -19, -6] });
  }
  update(t) {
    this.camPath(t, [
      [2.2, [0, 5, 100], [0, 2, 0], -0.3],
      [3.0, ...this.frame(this.A, 38), 0, 'x'],
      [3.72, ...this.frame(this.A, 35.5, { x: -1.6 }), 0.04, 's'],
      [4.05, ...this.frame(this.B, 36), -0.02, 'q'],
      [5.6, ...this.frame(this.B, 33, { x: 2.4 }), -0.06, 's'],
    ], { hand: 0.3, seed: 2 });
    super.update(t);
    this.A.update(t, this.beat);
    this.B.update(t, this.beat);
    const p = this.project(this.sunPos);
    this.bg.u.uCenter.value.copy(p.uv);
    this.bg.u.uRayRot.value = t * 0.35;
    const bp = this.beat.pulse(t, 8);
    this.sunG.rotation.z = Math.sin(t * 1.4) * 0.08;
    this.sun.scale.setScalar(1.05 * (1 + 0.06 * bp));
    this.rays.rotation.z = t * 0.6;
    this.rays.scale.setScalar(1 + 0.12 * bp);
    for (const c of this.clouds) c.m.position.x = c.x + t * c.v;
    for (const b of this.balloons) { b.m.position.y = b.y0 + (t - 2.2) * b.sp; b.m.position.x = b.x + Math.sin(t * 1.6 + b.ph) * 1.2; b.m.rotation.z = Math.sin(t * 2 + b.ph) * 0.15; }
    this.confetti.update(t);
  }
}

// ------------------------------------------------------------------ W3: city mouse
export class Ciudad extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#0b0524', mid: '#2a0f52', bottom: '#ff5f8f', midPos: 0.3, stars: 0.5, starBright: 1.3, bands: 0.07 }, fog: ['#3d1658', 40, 190] });
    const R = rng(7);
    const { bvox, wvox } = buildCity({ rng: R, count: 85, x0: -80, x1: 80, z0: -22, depth: 130, ground: -14, maxH: 40, lit: 0.5 });
    this.buildings = this.voxels(bvox, { seed: 71, edge: 0.45 });
    this.windows = this.voxels(wvox, { seed: 72 });
    // ground + street
    this.voxels([{ x: 0, y: -14.5, z: -60, sx: 260, sy: 1, sz: 200, c: col('#140a26'), g: 0 }], { seed: 73 });
    const lane = [];
    for (let i = -20; i <= 20; i++) lane.push({ x: i * 4, y: -13.95, z: 6, sx: 2, sy: 0.1, sz: 0.4, c: col('#ffd23f'), g: 0.6 });
    this.voxels(lane, { seed: 74 });
    // the mouse's building (foreground) with antenna + blinking light
    const fb = [{ x: 0, y: -14 + 9, z: -10, sx: 14, sy: 18, sz: 10, c: col('#2a1650'), g: 0 }];
    for (let yy = 0; yy < 7; yy++) for (let xx = 0; xx < 4; xx++) if ((xx + yy) % 3 !== 1) fb.push({ x: -4.5 + xx * 3, y: -11 + yy * 2.3, z: -4.9, sx: 1.6, sy: 1.3, sz: 0.2, c: col(['#ffd23f', '#ff9cc2', '#7df9ff'][(xx + yy) % 3]), g: 1.2 });
    fb.push({ x: 5, y: 7, z: -10, sx: 0.4, sy: 6, sz: 0.4, c: col('#8b7bb0'), g: 0 });
    this.voxels(fb, { seed: 75, edge: 0.4 });
    this.blink = this.voxels([{ x: 5, y: 10.3, z: -10, sx: 0.9, sy: 0.9, sz: 0.9, c: col('#ff2e4c'), g: 2.5 }], { seed: 76 });
    this.mouse = this.sprite(MOUSE, { pos: [-1, 8.3, -8], scale: 0.5, depth: 1.4, puff: 0.6, outline: '#140a26', seed: 77 });
    this.prop(this.mouse, { t0: 6.62, anim: 'drop', dur: 0.55, s: 0.5, bob: 0.08, beat: 0.08, wob: 0.03 });
    // cars: streaks of light along the street
    this.cars = new CubeCloud(40, ['#ffffff', '#ff2e4c', '#ffd23f'], { seed: 78, glow: 2.2 });
    this.add(this.cars.mesh);
    this.carR = Array.from({ length: 40 }, (_, i) => [R(), i % 2 ? 1 : -1, 2 + R() * 12, 0.6 + R() * 0.6]);
    this.sparkle = this.sprite(SPARKLE, { pos: [-7.5, 22, -6], scale: 0.3, depth: 0.6, seed: 79 });
    this.prop(this.sparkle, { t0: 7.18, anim: 'pop', s: 0.3, spin: 1.5, beat: 0.3 });

    this.A = this.lyrics([{ line: 'L3', y: 0, size: 0.24, keys: ['MUCHO'], keySize: 0.36, breakBefore: ['MUCHO'], maxW: 14, keyAnim: 'slam', keyDepth: 3.5 }], { pos: [0, 1, 2] });
    this.B = this.lyrics([{ line: 'L3b', y: 0, size: 0.22, keys: ['RATÓN', 'CIUDAD'], keyStyle: 'reze', keySize: 0.27, breakBefore: ['RATÓN', 'CIUDAD'], maxW: 16 }], { pos: [0, 27, -6] });
  }
  update(t) {
    this.camPath(t, [
      [5.3, ...this.frame(this.A, 34, { x: -9, y: -7 }), 0.08],
      [5.75, ...this.frame(this.A, 30, { x: -5, y: -5 }), 0.05, 'x'],
      [6.25, ...this.frame(this.A, 28.5, { x: -3.5, y: -4 }), 0.03, 's'],
      [6.55, ...this.frame(this.B, 37, { y: -1 }), -0.02, 'q'],
      [8.5, ...this.frame(this.B, 32, { x: 5, y: 1 }), 0.06, 's'],
    ], { hand: 0.3, seed: 3 });
    super.update(t);
    this.A.update(t, this.beat);
    this.B.update(t, this.beat);
    const wave = t > 7.15 ? Math.exp(-(t - 7.15) * 2.5) : 0;
    this.windows.material.uniforms.uGlowAdd.value = 0.25 * this.beat.pulse(t, 6) + 1.4 * wave;
    this.blink.visible = Math.sin(t * 9) > 0;
    this.carR.forEach(([r, dir, sp, s], i) => {
      const x = ((r * 160 + t * sp * 6 * dir) % 160 + 160) % 160 - 80;
      this.cars.set(i, x, -13.4, dir > 0 ? 3 : 8.5, s, 0, 0, 0, 3.5, 0.6, 0.8);
    });
    this.cars.done();
  }
}

// ------------------------------------------------------------------ W4: alarm / infidelity / NO
const WARN = {
  rows: [
    '.....YY.....',
    '....YYYY....',
    '....YKKY....',
    '...YYKKYY...',
    '...YYKKYY...',
    '..YYYKKYYY..',
    '..YYYYYYYY..',
    '.YYYYKKYYYY.',
    '.YYYYYYYYYY.',
    'YYYYYYYYYYYY',
  ],
  pal: { Y: { c: '#ffd23f', g: 0.35 }, K: '#1a0b0b' },
};

export class Infidelidad extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 2, top: '#1d0006', mid: '#4d0010', bottom: '#120008', rayA: '#ff2e4c', stars: 0, bands: 0.06, vignette: 0.7 } });
    const [L, Rh] = splitSprite(heartColored('#ff2e4c', '#8a0f2a', '#ffc2cc'), 7);
    this.heartG = new THREE.Group(); this.heartG.position.set(0, 7.5, -8); this.add(this.heartG);
    this.hl = this.sprite(L, { scale: 0.62, depth: 1.5, puff: 0.6, outline: '#1a0006', parent: this.heartG, seed: 13 });
    this.hr = this.sprite(Rh, { scale: 0.62, depth: 1.5, puff: 0.6, outline: '#1a0006', parent: this.heartG, seed: 14 });
    this.shards = new Burst(120, ['#ff2e4c', '#ffc2cc', '#8a0f2a'], { t0: 10.06, speed: 30, drag: 2.5, gravity: 22, life: 1.3, size: 0.45, origin: new THREE.Vector3(0, 7.5, -8), flat: 0.6, seed: 15, glow: 0.4 });
    this.add(this.shards.mesh);
    // warning signs pop on the beats
    const ws = [[-10, 0, -12, 0.42, 9.4], [10.5, -7, -12, 0.42, 9.46], [-9, -13, -14, 0.36, 10.12], [9, 13, -16, 0.34, 10.12]];
    ws.forEach(([x, y, z, s, t0], i) => { const m = this.sprite(WARN, { pos: [x, y, z], scale: s, depth: 1.2, puff: 0.5, outline: '#1a0b0b', rot: [0, 0, (i % 2 ? -1 : 1) * 0.2], seed: 16 + i }); this.prop(m, { t0, anim: 'pop', s, beat: 0.25, wob: 0.15, t1: 10.9, exit: 'shrink' }); });
    // giant NO
    this.no = this.text('¡NO!', { top: '#ffffff', bottom: '#ff2e4c', outline: '#14000a', outlineWidth: 1, depth: 5, shine: 0.6, glow: 0.12, seed: 17 });
    this.no.position.set(0, -1.5, 4);
    this.noBurst = new Burst(260, ['#ff2e4c', '#ffffff', '#ff9cc2', '#ffd23f'], { t0: 10.955, speed: 55, drag: 2.2, gravity: 10, life: 1.4, size: 0.6, origin: new THREE.Vector3(0, -1, 2), flat: 0.35, seed: 18, glow: 0.6 });
    this.add(this.noBurst.mesh);

    this.A = this.lyrics([{ line: 'L4', y: 0, size: 0.24, breakBefore: ['CON'], maxW: 14.6 }], { pos: [0, -1, 0] });
    this.B = this.lyrics([{ line: 'L4b', y: 0, size: 0.166, keys: ['INFIDELIDAD'], keyStyle: 'red', keySize: 0.3, breakBefore: ['INFIDELIDAD'], maxW: 14.6, keyDepth: 3.5 }], { pos: [0, -1, 0] });
  }
  update(t) {
    this.camPath(t, [
      [8.3, ...this.frame(this.A, 41, { x: 7, y: -5 }), 0.2],
      [9.35, ...this.frame(this.A, 35, { x: 3.5, y: -2.5 }), 0.13, 's'],
      [9.6, ...this.frame(this.B, 34, { x: 1.5, y: -1.5 }), 0.05, 'q'],
      [10.08, ...this.frame(this.B, 30), -0.1, 'x'],
      [10.9, ...this.frame(this.B, 29, { x: -0.8 }), -0.13, 's'],
      [11.05, [0, 0, 33], [0, -0.5, 0], 0.0, 'x'],
      [11.5, [0, 0, 27], [0, -0.5, 0], 0.06, 's'],
    ], { hand: 0.35, seed: 4 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 9.33, exitStyle: 'explode', exitDur: 0.45, force: 30, forward: 1.2 });
    this.A.group.visible = t < 9.8;
    this.B.update(t, this.beat, { exitAt: 10.86, exitStyle: 'explode', exitDur: 0.6, force: 55, forward: 1.4, jitter: t > 10.07 ? 0.45 : 0 });
    // heart: beats, then cracks in two
    const bp = this.beat.pulse(t, 7);
    const crack = smooth(10.06, 10.5, t);
    this.heartG.scale.setScalar(1 + 0.1 * bp * (1 - crack));
    this.heartG.visible = t < 11.0;
    this.hl.position.set(-crack * 4.5, -crack * 1.5, 0); this.hl.rotation.z = crack * 0.5;
    this.hr.position.set(crack * 4.5, -crack * 2.0, 0); this.hr.rotation.z = -crack * 0.6;
    this.shards.update(t);
    // NO slam
    const dt = t - 10.955 + 0.05;
    this.no.visible = dt >= 0;
    if (dt >= 0) {
      const k = clamp(dt / 0.16);
      const s = 0.44 * (1 + 1.6 * Math.pow(1 - k, 3)) * (1 + 0.1 * Math.exp(-dt * 8) * Math.cos(dt * 40));
      this.no.scale.setScalar(s);
      this.no.position.z = 4 + 10 * Math.pow(1 - k, 2);
      this.no.rotation.z = Math.sin(t * 40) * 0.03 * Math.exp(-dt * 4);
      setU(this.no, 'uJitter', 0.6 * Math.exp(-dt * 3));
      setU(this.no, 'uExplode', t > 11.32 ? clamp((t - 11.32) / 0.4) * 1.2 : 0);
      setU(this.no, 'uExplodeForce', 70); setU(this.no, 'uForward', 2.5);
    }
    this.noBurst.update(t);
  }
}
