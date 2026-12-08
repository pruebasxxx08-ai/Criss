// Kirara's first chorus (19.25 - 40.23 s): constellations and stars.
// K1 her DOMAIN EXPANSION (celestial sphere) -> K2 jackpot 7-7-7 -> K3 cosmic roulette "la suerte gira"
// -> K4 a music staff in the stars -> K5 "máxima tensión" (gauge + lightning) -> K6 "CONSTELACIÓN" written in stars
// -> K7 a star network that becomes a heart -> K8 title card HAKARI x KIRARA
import * as THREE from 'three';
import { World, setU } from './base.js';
import { chipRain, starSky, typeOn, popS, Comets, Lightning, Equalizer } from './kit.js';
import { SlotMachine, Roulette, seven, star5, CHERRY, BELL, GEM, Marquee, rectPath } from '../magia/casino.js';
import { magicCircle, celestialSphere } from '../magia/dominio.js';
import { Constellation, randomConstellation, strokesGeo, heartGeo } from '../magia/constelacion.js';
import { GlowField, LineField } from '../magia/glow.js';
import { MUSIC } from '../sprites.js';
import { CubeCloud, Burst, Field } from '../particles.js';
import { col } from '../voxel.js';
import { rng, clamp, smooth, lerp, easeOutCubic, easeInCubic, easeInOutCubic } from '../util.js';

export const PINK_T = { top: '#ffffff', bottom: '#ff5fd0', outline: '#2a0526', shine: 0.4, glow: 0.3 };
export const note = (c) => ({ rows: MUSIC.rows, pal: { W: { c, g: 0.55 } } });

/** a few faint random constellations far behind (sky decoration) */
export function skyFigures(w, o = {}) {
  const R = rng(o.seed ?? 7);
  const out = [];
  for (let i = 0; i < (o.n ?? 6); i++) {
    const geo = randomConstellation(R, 6 + Math.floor(R() * 4), 9);
    const c = new Constellation({ geo, t0: (o.t0 ?? 0) + i * (o.step ?? 0.25), dur: 0.9, scale: o.scale ?? 1.6, color: (o.colors || ['#8b5cf6', '#38bdf8'])[i % 2], starColor: '#e0e7ff', lineW: 0.08, starSize: 30, lineK: 0.55, starK: 1.0, pos: [(i % 3 - 1) * 46 + (R() - 0.5) * 10, (i < 3 ? 34 : -30) + (R() - 0.5) * 8 + (o.y ?? 0), (o.z ?? -70) - R() * 30] });
    w.light(c); out.push(c);
  }
  return out;
}

// ------------------------------------------------------------------ K1: Kirara's domain
export class DominioK extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 3, top: '#02010a', mid: '#0d0628', bottom: '#1f0a3d', midPos: 0.5, stars: 0.6, starBright: 1.3, bands: 0.03, neb: 0.85, nebA: '#5b21b6', nebB: '#db2777' } });
    this.sky = this.light(celestialSphere({ r: 70, t0: 18.95, dur: 1.3, color: '#a78bfa', color2: '#ffd23f', stars: 520, seed: 91 }));
    this.sky.group.position.set(0, 5, 0);
    this.mc = this.light(magicCircle({ r: 12.5, t0: 19.1, dur: 0.8, color: '#ff5fd0', color2: '#b794ff', n: 5, m: 2, ticks: 60, runes: 10 }));
    this.mc.group.position.set(0, 5, -8);
    this.mc2 = this.light(magicCircle({ r: 22, t0: 19.3, dur: 1.0, color: '#b794ff', color2: '#ffd23f', n: 8, m: 3, ticks: 80, runes: 16, width: 0.2 }));
    this.mc2.group.position.set(0, 5, -24);
    this.A = this.stack('L10', [
      { words: ['DIME', 'QUE'], size: 0.23, style: 'kirara' },
      { words: ['SÍ'], size: 0.62, style: 'kiraraKey', key: true, anim: 'slam' },
    ], { pos: [0, 10, 0] });
    this.B = this.stack('L11', [
      { words: ['YA', 'APUESTO'], size: 0.19, style: 'kirara' },
      { words: ['TODO'], size: 0.46, style: 'gold', key: true, anim: 'slam' },
    ], { pos: [0, 10, 0] });
    this.title = [this.overlay('EXPANSIÓN', { style: PINK_T, y: 0.37, size: 0.05, fill: 0.8 }), this.overlay('DE DOMINIO', { style: PINK_T, y: 0.315, size: 0.036, fill: 0.7, seed: 778 })];
    this.burst = new Burst(150, ['#ff5fd0', '#ffffff', '#b794ff', '#ffd23f'], { t0: 19.9, speed: 42, drag: 2.3, gravity: 3, life: 1.2, size: 0.4, origin: new THREE.Vector3(0, 4, 0), flat: 0.7, seed: 92, glow: 1.0 });
    this.add(this.burst.mesh);
  }
  update(t) {
    this.camPath(t, [
      [18.8, [0, 5, 22], [0, 5, -10], -0.8],
      [19.5, [0, 5.5, 45], [0, 5.5, 0], 0, 'x'],
      [20.0, [-2, 5.5, 42], [0, 5.5, 0], 0.04, 's'],
      [20.95, [2, 6, 38], [0, 5.5, 0], -0.04, 's'],
    ], { hand: 0.3, seed: 21 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 20.06, exitStyle: 'explode', force: 35 });
    this.B.update(t, this.beat);
    this.sky.group.rotation.set(0.2, t * 0.12, 0);
    this.mc.group.rotation.z = -t * 0.55; this.mc2.group.rotation.z = t * 0.22;
    this.mc.group.scale.setScalar(1 + 0.05 * this.beat.pulse(t, 8));
    typeOn(this.title[0], t, 19.3, 0.35, 20.85); typeOn(this.title[1], t, 19.5, 0.35, 20.85);
    this.bg.u.uBright.value = 0.12 + 0.88 * smooth(18.95, 19.5, t);
    this.burst.update(t);
  }
}

// ------------------------------------------------------------------ K2: jackpot 7-7-7 (ya apuesto TODO)
export class Jackpot extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 1, rays: 20, rayA: '#4a0d3a', rayB: '#14020f', stars: 0.3, bands: 0, vignette: 0.8 } });
    const syms = [seven('#ff2e4c'), star5('#ff5fd0'), CHERRY, BELL, GEM, star5('#b794ff'), CHERRY, seven('#ffc21f')];
    this.stops = [21.35, 21.8, 22.25];
    this.slot = new SlotMachine({ symbols: syms, title: 'JACKPOT', bulbs: ['#ff5fd0', '#ffd23f', '#b794ff'], frame: '#ff5fd0', top: '#5b21b6',
      spins: this.stops.map((t1, r) => ({ t0: 20.42, t1, target: 0, speed: 24 + r * 2 })), pull: 20.39 });
    this.slot.group.scale.setScalar(0.72); this.slot.group.position.set(0, -3, -4);
    this.add(this.slot.group);
    this.A = this.stack('L11', [{ words: ['TODO'], size: 0.5, style: 'gold', key: true, anim: 'slam' }], { pos: [0, 17.5, 0] });
    this.big = this.text('¡JACKPOT!', { top: '#ffffff', bottom: '#ffd23f', outline: '#3a1500', depth: 3, shine: 0.7, glow: 0.35, seed: 93 });
    this.big.position.set(0, 4, 8);
    this.coins = new Burst(220, ['#ffd23f', '#ffe68a', '#ffffff', '#ff5fd0'], { t0: 22.25, speed: 48, drag: 1.8, gravity: 22, life: 1.8, size: 0.55, origin: new THREE.Vector3(0, -8, 4), flat: 0.6, seed: 94, glow: 0.6 });
    this.add(this.coins.mesh);
    chipRain(this, { n: 14, t0: 22.25, z: -2, d: 20, w: 40, h: 60, speed: 22, seed: 95 });
    const g = 7.4 * 0.72;
    this.flare = this.light(new GlowField(this.stops.map((ts, i) => ({ p: [(i - 1) * g, -3, 4], c: '#fff3c4', s: 200, spike: 1, k: 1.2, t0: ts })), { scale: 40, pop: 3, twinkle: 0.2 }));
  }
  update(t) {
    this.camPath(t, [
      [20.85, [0, 4, 54], [0, 3.5, 0], 0.05],
      [21.3, [0, 0, 46], [0, -1.8, 0], 0, 'o'],
      [22.2, [0, 0, 43], [0, -1.8, 0], 0.02, 's'],
      [22.45, [0, 3, 55], [0, 2.5, 0], -0.03, 'x'],
      [23.1, [0, 3, 51], [0, 2.5, 0], 0.35, 's'],
    ], { hand: 0.3, seed: 23 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 21.22, exitStyle: 'shrink' });
    const jp = t - 22.25;
    this.slot.update(t, (jp > 0 ? 2.5 * Math.exp(-jp * 2) : 0) + this.beat.pulse(t, 8));
    this.big.visible = jp > 0;
    this.big.scale.setScalar(0.22 * popS(t, 22.25, 0.35, 1e9, 2.6));
    this.big.position.z = 8 + 4 * clamp(jp / 0.8);
    setU(this.big, 'uExplode', clamp((t - 22.85) / 0.5) * 1.2);
    this.coins.update(t);
  }
}

// ------------------------------------------------------------------ K3: cosmic roulette (la suerte gira)
export class Suerte extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 3, top: '#020312', mid: '#0b0a33', bottom: '#2a0b4a', midPos: 0.5, stars: 0.6, starBright: 1.2, bands: 0.03, neb: 0.7, nebA: '#1d4ed8', nebB: '#9333ea' } });
    starSky(this, { n: 300, r: 160, seed: 101 });
    this.wheel = new Roulette({ pockets: 37, radius: 11, colA: '#e11d74', colB: '#140a2e', zero: '#2bff88', rim: '#4c1d95', spin: 1.4, ballSpin: -6.2, drop: 25.05, pocket: 0 });
    this.wheel.group.position.set(0, -8, -6);
    this.add(this.wheel.group);
    this.mc = this.light(magicCircle({ r: 17, t0: 23.0, dur: 0.9, color: '#b794ff', color2: '#ff5fd0', n: 12, m: 5, ticks: 37, runes: 12, width: 0.25 }));
    this.mc.group.rotation.x = -Math.PI / 2; this.mc.group.position.set(0, -9.5, -6);
    this.A = this.stack('L12', [
      { words: ['LA', 'SUERTE'], size: 0.21, style: 'kirara' },
      { words: ['GIRA'], size: 0.5, style: 'kiraraKey', key: true, anim: 'slam' },
    ], { pos: [0, 16, 0] });
    this.B = this.stack('L13', [
      { words: ['CUANDO'], size: 0.29, style: 'kirara' },
      { words: ['ESTÁS'], size: 0.33, style: 'white' },
      { words: ['AQUÍ'], size: 0.46, style: 'kiraraKey', key: true, anim: 'slam' },
    ], { pos: [0, 18, 0] });
    this.ballGlow = this.light(new GlowField([{ p: [0, 0, 0], c: '#ffffff', s: 80, spike: 1, k: 1.5 }], { scale: 40, pop: 0, twinkle: 0 }));
    this.win = this.light(new GlowField([{ p: [0, 0, 0], c: '#2bff88', s: 380, spike: 1, k: 1.3, t0: 25.58 }], { scale: 40, pop: 3 }));
    this.star = this.light(new Constellation({ text: '★', t0: 25.9, dur: 0.45, scale: 2.3, color: ['#ffd23f'], starColor: '#ffffff', lineW: 0.3, starSize: 64, lineK: 1.8, starK: 1.8, pop: 3, pos: [0, 4, -10] }));
    this.starGlow = this.light(new GlowField([{ p: [0, 4, -10.5], c: '#ffd23f', s: 260, spike: 1, k: 0.9, t0: 26.3 }], { scale: 40, pop: 2, twinkle: 0.2 }));
    this.comets = new Comets(this, [
      { t0: 23.3, from: [-70, 40, -60], dir: [1, -0.35, 0], speed: 110, len: 20, c: '#c4b5fd' },
      { t0: 24.4, from: [70, 30, -50], dir: [-1, -0.4, 0], speed: 100, len: 18, c: '#ffd6f5' },
      { t0: 26.2, from: [-60, 20, -40], dir: [1, -0.1, 0], speed: 120, len: 22, c: '#ffffff' },
    ]);
  }
  ballWorld() { this.wheel.group.updateMatrixWorld(); return this.wheel.ball.getWorldPosition(new THREE.Vector3()); }
  portal() { return this.project(new THREE.Vector3(0, 4, -10), 3); }
  update(t) {
    const TAU = Math.PI * 2;
    this.camPath(t, [
      [22.9, [0, 30, 72], [0, 2, -6], 0.3],
      [23.4, [0, 17, 50], [0, 4, -4], 0, 'x'],
      [23.85, [1, 16, 48], [0, 4, -4], 0, 's'],
      [24.5, [-1, 16, 48], [0, 4, -4], TAU, 'io'],
      [25.5, [1, 15, 46], [0, 4, -4], TAU + 0.03, 's'],
      [26.0, [0, 14, 46], [0, 3, -4], TAU, 's'],
      [26.7, [0, 4, 44], [0, 1.5, -8], TAU - 0.04, 's'],
      [27.4, [0, 4, 12], [0, 4, -10], TAU, 'i'],
    ], { hand: 0.3, seed: 25 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 24.52, exitStyle: 'explode', force: 35 });
    this.B.update(t, this.beat, { exitAt: 25.98, exitStyle: 'explode', force: 35 });
    this.star.group.scale.setScalar(1 + 0.06 * this.beat.pulse(t, 7));
    this.star.group.rotation.z = 0.08 * Math.sin(t * 2);
    this.wheel.update(t);
    const bp = this.ballWorld();
    this.ballGlow.mesh.position.copy(bp);
    this.win.mesh.position.copy(bp);
    this.mc.group.rotation.z = t * 0.6;
    this.comets.update(t);
  }
}

// ------------------------------------------------------------------ K4: a music staff in the stars
function noteGeo() {
  const head = (ox, oy) => [[0.9 + ox, 0.5 + oy], [0 + ox, 1.1 + oy], [-1.1 + ox, 0.7 + oy], [-0.9 + ox, -0.3 + oy], [0.1 + ox, -0.8 + oy], [0.9 + ox, 0.5 + oy]];
  return strokesGeo([head(0, 0), [[0.9, 0.5], [0.9, 6]], [[0.9, 6], [5.9, 7]], [[0.9, 5], [5.9, 6]], [[5.9, 7], [5.9, 1.5]], head(5, 1)]);
}

export class Musica extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 3, top: '#05021a', mid: '#1a0a3a', bottom: '#3a0a4a', midPos: 0.5, stars: 0.5, bands: 0.04, neb: 0.8, nebA: '#7c3aed', nebB: '#ec4899' } });
    starSky(this, { n: 260, r: 150, seed: 111 });
    const segs = [];
    const yS = (l, x) => -5 + l * 1.7 + Math.sin(x * 0.08) * 3;
    for (let l = 0; l < 5; l++) for (let i = 0; i < 44; i++) {
      const x0 = -66 + i * 3, x1 = x0 + 3;
      segs.push({ a: [x0, yS(l, x0), -6], b: [x1, yS(l, x1), -6], c: l % 2 ? '#f0abfc' : '#c4b5fd', w: 1, k: 1.0, t0: 27.25 + i * 0.018, d: 0.03 });
    }
    this.staff = this.light(new LineField(segs, { width: 0.13 }));
    const R = rng(112);
    const beats = this.tl.beats.filter((b) => b > 27.3 && b < 31.9);
    const cols = ['#ff5fd0', '#ffffff', '#b794ff', '#ffd23f', '#38e8ff'];
    beats.forEach((b, i) => {
      const x = -15 + ((i * 3) % 8) * 4.2 + R() * 1.5;
      const m = this.sprite(note(cols[i % cols.length]), { pos: [x, yS(Math.floor(R() * 4), x) + 1.6, -5], scale: 0.32, depth: 1.2, puff: 0.5, outline: '#1b0a2a', seed: 113 + i });
      this.prop(m, { t0: b - 0.04, t1: b + 1.5, anim: 'pop', exit: 'shrink', s: 0.32, bob: 0.5, beat: 0.15, wob: 0.15 });
    });
    this.eq = new Equalizer(this, { n: 18, width: 34, height: 8, rows: 8, pos: [0, -18, -4], seed: 114 });
    this.A = this.stack('L14', [
      { words: ['TÚ', 'ERES'], size: 0.27, style: 'kirara' },
      { words: ['MÚSICA'], size: 0.31, style: 'kiraraKey', key: true, anim: 'slam' },
      { words: ['PARA', 'MÍ'], size: 0.27, style: 'white', key: ['MÍ'], keyStyle: 'kiraraKey' },
    ], { pos: [0, 17, 0] });
    this.big = this.light(new Constellation({ geo: noteGeo(), t0: 29.9, dur: 0.55, scale: 2.0, color: '#ff7ae0', starColor: '#ffffff', lineW: 0.3, starSize: 70, lineK: 1.7, starK: 1.8, pos: [2, 6, -8] }));
    this.figs = skyFigures(this, { seed: 115, t0: 27.4, colors: ['#ec4899', '#8b5cf6'] });
  }
  update(t) {
    this.camPath(t, [
      [27.2, [0, 18, 60], [0, 10, 0], -0.1],
      [27.7, [0, 6, 48], [0, 4.5, 0], 0, 'x'],
      [29.4, [-1.5, 6, 45], [0, 4.5, 0], 0.03, 's'],
      [30.2, [3, 6, 38], [3, 5.5, 0], -0.04, 's'],
      [31.7, [14, 3, 30], [14, 2, -6], 0.08, 's'],
    ], { hand: 0.3, seed: 27 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 29.85, exitStyle: 'explode', force: 40 });
    this.eq.update(t, this.beat);
    this.big.group.scale.setScalar(1 + 0.06 * this.beat.pulse(t, 7));
  }
}

// ------------------------------------------------------------------ K5: máxima tensión (gauge + lightning)
export class Tension extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 1, rays: 24, rayA: '#3a0820', rayB: '#0e0208', stars: 0.2, bands: 0, vignette: 0.85 } });
    const v = [];
    for (let i = 0; i <= 44; i++) {
      const a = Math.PI * (1 - i / 44);
      const c = i < 24 ? '#2bff88' : i < 34 ? '#ffd23f' : '#ff2e4c';
      for (let r = 0; r < 3; r++) { const rr = 11 + r * 1.05; v.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr, z: 0, sx: 1.15, sy: 1.15, sz: 1.2, c: col(c), g: i > 34 ? 0.9 : 0.45 }); }
      if (i % 4 === 0) v.push({ x: Math.cos(a) * 9.4, y: Math.sin(a) * 9.4, z: 0, sx: 0.55, sy: 0.55, sz: 0.6, c: col('#ffffff'), g: 0.8 });
    }
    for (let y = 0; y <= 13; y += 1) for (let x = -14; x <= 14; x += 1) { const d = Math.hypot(x, y); if (d <= 14.6 && d > 0.5) v.push({ x, y, z: -0.9, sx: 1, sy: 1, sz: 0.6, c: col(d > 13.8 ? '#ffc21f' : '#160818'), g: d > 13.8 ? 0.5 : 0.02 }); }
    v.push({ x: 0, y: 0, z: 0.6, sx: 2.4, sy: 2.4, sz: 1.4, c: col('#ffffff'), g: 0.6 });
    this.gauge = this.voxels(v, { pos: [0, -9, -4], seed: 121, edge: 0.3 });
    this.needle = new THREE.Group();
    this.needle.position.set(0, -9, -2.6);
    this.voxels(Array.from({ length: 12 }, (_, i) => ({ x: i * 0.85, y: 0, z: 0, sx: 0.9, sy: 0.5 + (11 - i) * 0.05, sz: 0.5, c: col(i > 8 ? '#ffffff' : '#ff3355'), g: 0.9 })), { parent: this.needle, seed: 122 });
    this.add(this.needle);
    this.maxT = this.text('MAX', { top: '#ffffff', bottom: '#ff3355', outline: '#2a0008', depth: 1.5, shine: 0.6, glow: 0.4, seed: 123 });
    this.maxT.position.set(10.5, -4.2, -3); this.maxT.scale.setScalar(0.18);
    this.bolts = new Lightning(this, { bolts: 5, n: 9, color: '#e0f2ff', width: 0.32, seed: 124 });
    this.sparks = new Burst(140, ['#ffffff', '#bfe9ff', '#ff3355', '#ffd23f'], { t0: 33.25, speed: 44, drag: 2.4, gravity: 8, life: 1.0, size: 0.4, origin: new THREE.Vector3(9, -4, -2), flat: 0.6, seed: 125, glow: 1.0 });
    this.add(this.sparks.mesh);
    this.A = this.stack('L16', [
      { words: ['VIVIR'], size: 0.36, style: 'kirara' },
      { words: ['LA', 'VIDA', 'EN'], size: 0.187, style: 'white' },
      { words: ['MÁXIMA'], size: 0.31, style: 'jackpot' },
      { words: ['TENSIÓN'], size: 0.27, style: 'jackpot', key: true, anim: 'slam' },
    ], { pos: [0, 17, 0] });
  }
  angle(t) {
    const k = easeInCubic(smooth(31.6, 33.3, t));
    let a = lerp(Math.PI * 0.96, 0.16, k);
    if (t > 33.0) a += Math.sin(t * 61) * 0.06 + Math.sin(t * 37) * 0.04;
    return a;
  }
  update(t) {
    this.camPath(t, [
      [31.5, [0, -2, 40], [0, -2, 0], 0.25],
      [32.0, [0, 4, 47], [0, 4.5, 0], 0, 'x'],
      [33.2, [1.5, 4, 44], [0, 4.5, 0], -0.03, 's'],
      [33.8, [-1, 4, 41], [0, 4, 0], 0.05, 's'],
    ], { hand: 0.35, seed: 29 });
    super.update(t);
    this.A.update(t, this.beat, { jitter: t > 33.25 ? 0.25 * Math.exp(-(t - 33.25) * 3) : 0 });
    const a = this.angle(t);
    this.needle.rotation.z = a;
    const tip = new THREE.Vector3(Math.cos(a) * 9.6, -9 + Math.sin(a) * 9.6, -2.4);
    const on = smooth(32.55, 32.85, t);
    const R = rng(Math.floor(t * 9) + 7);
    const pairs = Array.from({ length: 5 }, (_, i) => [tip, new THREE.Vector3((R() - 0.5) * 40, -9 + 6 + R() * 22, -6 - R() * 6)]);
    this.bolts.update(t, pairs, 1.6, on);
    this.maxT.scale.setScalar(0.18 * (1 + (t > 33.2 ? 0.35 * Math.abs(Math.sin(t * 14)) : 0)));
    this.sparks.update(t);
    this.bg.u.uRayRot.value = t * (0.4 + 2.0 * on);
    this.bg.u.uCenter.value.set(0.5, 0.32);
  }
}

// ------------------------------------------------------------------ K6: "CONSTELACIÓN" written in stars
export class Constelacion extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 3, top: '#02010c', mid: '#0a0630', bottom: '#220a40', midPos: 0.5, stars: 0.7, starBright: 1.4, bands: 0.03, neb: 0.8, nebA: '#4338ca', nebB: '#c026d3' } });
    starSky(this, { n: 300, r: 170, seed: 131 });
    skyFigures(this, { seed: 132, t0: 33.8, z: -80 });
    this.duo = this.light(new GlowField([
      { p: [-12, 21, -3], c: '#2bff88', s: 130, spike: 1, k: 1.6, t0: 33.4 },
      { p: [12, 21, -3], c: '#ff5fd0', s: 130, spike: 1, k: 1.6, t0: 33.4 },
    ], { scale: 40, pop: 2, twinkle: 0.1 }));
    this.link = this.light(new LineField([{ a: [0, 21, -3], b: [0, 21, -3], c: '#fff0fb', w: 1, k: 1.4, t0: 33.81, d: 0.001 }], { width: 0.34 }));
    this.A = this.stack('L17', [
      { words: ['UNIDOS'], size: 0.33, style: 'kiraraKey', key: true, anim: 'slam' },
      { words: ['COMO', 'UNA'], size: 0.23, style: 'white' },
    ], { pos: [0, 15.5, 0] });
    const cs = { scale: 0.46, starColor: '#ffffff', lineW: 0.36, starSize: 30, lineK: 1.5, starK: 1.6, pop: 3 };
    this.c1 = this.light(new Constellation({ text: 'CONSTE', t0: 35.05, dur: 0.32, color: '#ff7ae0', pos: [0, 5, 0], ...cs }));
    this.c2 = this.light(new Constellation({ text: 'LACIÓN', t0: 35.33, dur: 0.32, color: '#b794ff', pos: [0, -1.4, 0], ...cs }));
    this.dust = new Field(50, ['#ffd6f5', '#c4b5fd', '#ffffff'], { box: [60, 70, 40], center: new THREE.Vector3(0, 0, -25), vel: -2.5, size: 0.16, glow: 0.8, seed: 133, sway: 1.5 });
    this.add(this.dust.mesh);
  }
  update(t) {
    this.camPath(t, [
      [33.7, [0, 22, 56], [0, 14, 0], -0.12],
      [34.2, [0, 9, 45], [0, 8.5, 0], 0, 'x'],
      [35.0, [-1.5, 7, 47], [0, 6.5, 0], 0.03, 's'],
      [35.95, [1.5, 6.5, 44], [0, 6, 0], -0.03, 's'],
    ], { hand: 0.3, seed: 31 });
    super.update(t);
    this.A.update(t, this.beat);
    // the two stars meet and orbit each other
    const k = easeInOutCubic(smooth(33.45, 33.85, t));
    const r = lerp(12, 3.2, k), a = k >= 1 ? (t - 33.85) * 2.2 : 0;
    const g = [-r * Math.cos(a), 21 + r * Math.sin(a) * 0.35], p = [r * Math.cos(a), 21 - r * Math.sin(a) * 0.35];
    this.duo.setPos(0, g[0], g[1], -3); this.duo.setPos(1, p[0], p[1], -3); this.duo.done('pos');
    this.link.setSeg(0, [g[0], g[1], -3], [p[0], p[1], -3]); this.link.done();
    const bp = this.beat.pulse(t, 7);
    this.c1.group.scale.setScalar(1 + 0.04 * bp); this.c2.group.scale.setScalar(1 + 0.04 * bp);
    this.dust.update(t);
  }
}

// ------------------------------------------------------------------ K7: star network -> heart (gran conexión)
export class Conexion extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 3, top: '#06010e', mid: '#1c0630', bottom: '#3a0a3f', midPos: 0.5, stars: 0.6, starBright: 1.3, bands: 0.03, neb: 0.8, nebA: '#be185d', nebB: '#7c3aed' } });
    starSky(this, { n: 300, r: 160, seed: 141 });
    const R = rng(142);
    const N = 46, nodes = [];
    for (let i = 0; i < N; i++) nodes.push([(R() - 0.5) * 34, -12 + R() * 36, -16 + R() * 9]);
    const words = [35.95, 36.21, 36.34, 36.47, 36.75, 37.0, 37.27, 37.54];
    const segs = [];
    words.forEach((tw, wi) => {
      for (let j = 0; j < 7; j++) {
        const a = Math.floor(R() * N);
        let best = -1, bd = 1e9;
        for (let b = 0; b < N; b++) { if (b === a) continue; const d = Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]) + R() * 4; if (d < bd) { bd = d; best = b; } }
        segs.push({ a: nodes[a], b: nodes[best], c: wi % 2 ? '#f0abfc' : '#c4b5fd', w: 1, k: 1.1, t0: tw + j * 0.025, d: 0.14 });
      }
    });
    this.net = this.light(new LineField(segs, { width: 0.11 }));
    this.netStars = this.light(new GlowField(nodes.map((p, i) => ({ p, c: i % 3 ? '#ffffff' : '#ffd6f5', s: 50 + R() * 30, spike: 0.8, k: 1.4, t0: 35.7 + R() * 0.5 })), { scale: 40, pop: 2, twinkle: 0.4 }));
    this.heart = this.light(new Constellation({ geo: heartGeo(22, 0.5), t0: 37.45, dur: 0.42, color: '#ff5fd0', starColor: '#ffffff', lineW: 0.5, starSize: 54, lineK: 2.0, starK: 2.0, pop: 3, pos: [0, -5, -9] }));
    this.A = this.stack('L18', [
      { words: ['PORQUE', 'NO', 'HAY'], size: 0.145, style: 'white' },
      { words: ['AMOR'], size: 0.45, style: 'kiraraKey', key: true, anim: 'slam' },
      { words: ['SIN', 'UNA', 'GRAN'], size: 0.156, style: 'white' },
      { words: ['CONEXIÓN'], size: 0.24, style: 'kiraraKey', key: true, anim: 'slam' },
    ], { pos: [0, 13.5, 0] });
    this.burst = new Burst(200, ['#ff5fd0', '#ffffff', '#ffd6f5', '#b794ff'], { t0: 37.54, speed: 50, drag: 2.2, gravity: 2, life: 1.4, size: 0.4, origin: new THREE.Vector3(0, -5, -6), flat: 0.8, seed: 143, glow: 1.1 });
    this.add(this.burst.mesh);
  }
  portal() { return this.project(new THREE.Vector3(0, -5, -9), 3.5); }
  update(t) {
    this.camPath(t, [
      [35.8, [0, 3, 58], [0, 4, 0], 0.1],
      [36.3, [0, 3.5, 47], [0, 3.5, 0], 0, 'x'],
      [37.5, [-1.5, 3.5, 45], [0, 3, 0], 0.02, 's'],
      [38.1, [0, -3, 26], [0, -5, -9], -0.03, 'i'],
    ], { hand: 0.3, seed: 33 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 37.85, exitStyle: 'shrink' });
    const bp = this.beat.pulse(t, 7);
    this.heart.group.scale.setScalar(1 + 0.07 * bp + 0.15 * popS(t, 37.54, 0.25) * Math.exp(-Math.max(0, t - 37.8) * 4));
    this.burst.update(t);
  }
}

// ------------------------------------------------------------------ K8: title card HAKARI x KIRARA
export class Titulo extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 3, top: '#02010a', mid: '#0c0626', bottom: '#220a30', midPos: 0.5, stars: 0.55, starBright: 1.2, bands: 0.04, neb: 0.7, nebA: '#0e7a3c', nebB: '#be185d' } });
    starSky(this, { n: 240, r: 160, seed: 151 });
    skyFigures(this, { seed: 154, t0: 38.1, z: -95, colors: ['#10b981', '#ec4899'] });
    const cs = { scale: 0.42, starColor: '#ffffff', lineW: 0.36, starSize: 30, lineK: 1.5, starK: 1.6, pop: 3 };
    this.n1 = this.light(new Constellation({ text: 'HAKARI', t0: 38.1, dur: 0.45, color: '#2bff88', pos: [0, 11, 0], ...cs }));
    this.x = this.light(new Constellation({ text: '×', t0: 38.6, dur: 0.15, color: '#ffd23f', pos: [0, 6, 0], ...cs, scale: 0.6, starSize: 36 }));
    this.n2 = this.light(new Constellation({ text: 'KIRARA', t0: 38.75, dur: 0.45, color: '#ff5fd0', pos: [0, 1, 0], ...cs }));
    this.bulbs = new Marquee(rectPath(19.5, 18.5, 1.3).map(([x, y]) => [x, y + 6, -1.5]), { colors: ['#2bff88', '#ffd23f', '#ff5fd0'], speed: 12, size: 0.42 });
    this.add(this.bulbs.mesh);
    this.sub = this.text('APUESTO POR TI', { top: '#fffbe6', bottom: '#ffc21f', outline: '#2a1400', depth: 2, shine: 0.6, glow: 0.2, seed: 152 });
    this.sub.position.set(0, -6.3, 0);
    this.burst = new Burst(200, ['#2bff88', '#ff5fd0', '#ffd23f', '#ffffff'], { t0: 38.07, speed: 55, drag: 2.0, gravity: 4, life: 1.5, size: 0.45, origin: new THREE.Vector3(0, 6, -4), flat: 0.8, seed: 153, glow: 0.9 });
    this.add(this.burst.mesh);
  }
  update(t) {
    this.camPath(t, [
      [37.9, [0, 4, 30], [0, 3, 0], 0.2],
      [38.5, [0, 3.5, 47], [0, 3, 0], 0, 'o'],
      [39.6, [-1.2, 3.5, 45], [0, 3, 0], 0.03, 's'],
      [40.3, [1.2, 3, 41], [0, 3, 0], -0.35, 's'],
    ], { hand: 0.25, seed: 35 });
    super.update(t);
    this.bulbs.update(t, this.beat.pulse(t, 8) * 1.2);
    this.bulbs.mesh.visible = t > 38.2;
    this.sub.scale.setScalar(0.145 * popS(t, 39.0, 0.35));
    const bp = this.beat.pulse(t, 7);
    for (const c of [this.n1, this.x, this.n2]) c.group.scale.setScalar(1 + 0.04 * bp);
    this.burst.update(t);
  }
}
