// Hakari's verse (0 - 19.25 s): casino magic.
// H1 casino hall -> H2 DOMAIN EXPANSION (LED 4:11) -> H3 revolver "ruleta rusa" -> H4 royal flush
// -> H5 "musa" written in stars -> H6 dice -> H7 casino from day to night -> H8 coin flip (Kirara's domain opens)
import * as THREE from 'three';
import { World, buildCity, setU } from './base.js';
import { casinoHall, chipRain, starSky, typeOn, popS, Comets, slab } from './kit.js';
import { SlotMachine, Led7, Cylinder, cardGroup, diceMesh, DICE_FACE, chipMesh, Marquee, rectPath, seven, star5, CHERRY, BELL, GEM, SPADE, DIAMOND } from '../magia/casino.js';
import { magicCircle } from '../magia/dominio.js';
import { Constellation, randomConstellation } from '../magia/constelacion.js';
import { GlowField, LineField } from '../magia/glow.js';
import { heartColored, SUN, circleSprite, SPARKLE } from '../sprites.js';
import { CubeCloud, Burst, Field } from '../particles.js';
import { col } from '../voxel.js';
import { rng, clamp, smooth, lerp, easeOutCubic, easeInCubic, easeOutBack, easeInOutCubic } from '../util.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
const HEART_RED = heartColored('#ff2e4c', '#a3123a');

// ------------------------------------------------------------------ H1: casino hall (hook)
export class Intro extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#020806', mid: '#071f16', bottom: '#1f0a33', midPos: 0.45, stars: 0.2, bands: 0.08, bandCount: 12 }, fog: ['#0a1410', 60, 210] });
    casinoHall(this, { seed: 3, floorY: -16 });
    chipRain(this, { n: 14, z: -4, d: 44, w: 42, h: 74, speed: 15, seed: 4 });
    this.slot = new SlotMachine({ title: 'JACKPOT', spins: [0, 1, 2].map((r) => ({ t0: 0, t1: 99, target: 0, speed: 18 + r * 4 })) });
    this.slot.group.scale.setScalar(1.0); this.slot.group.position.set(0, -4.2, -96);
    this.add(this.slot.group);
    this.A = this.stack('L1', [
      { words: ['SOY'], size: 0.34, style: 'hakari', anim: 'pop' },
      { words: ['EXPERTO'], size: 0.3, style: 'hakari' },
      { words: ['EN', 'OTRA'], size: 0.26, style: 'white' },
      { words: ['MATERIA'], size: 0.32, style: 'hakariKey', key: true, anim: 'slam' },
    ], { pos: [0, 12, 0] });
    this.glints = new CubeCloud(40, ['#fff3c4', '#ffffff', '#2bff88'], { seed: 13, glow: 1.5 });
    this.add(this.glints.mesh);
    const R = rng(14);
    this.gl = Array.from({ length: 40 }, () => [(R() - 0.5) * 50, (R() - 0.3) * 50, -10 - R() * 60, R() * 6.28, 0.2 + R() * 0.3]);
  }
  update(t) {
    this.camPath(t, [
      [0, [0, -5, 52], [0, 5.5, 0], 0.06],
      [0.6, [-1, -4.5, 46], [0, 5.5, 0], 0.0, 'o'],
      [1.75, [1, -4, 41], [0, 5.8, 0], -0.04, 's'],
    ], { hand: 0.28, seed: 1 });
    super.update(t);
    this.A.update(t, this.beat);
    this.slot.update(t, this.beat.pulse(t, 6));
    this.gl.forEach(([x, y, z, ph, s], i) => { const tw = Math.max(0, Math.sin(t * 4 + ph * 3)); this.glints.set(i, x, y, z, s * tw, t, t, 0); });
    this.glints.done();
  }
}

// ------------------------------------------------------------------ H2: Hakari's domain (4 min 11 s)
export class DominioH extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 1, rays: 22, rayA: '#0e5a2c', rayB: '#020d07', stars: 0.25, bands: 0, vignette: 0.8 } });
    // giant reels = the walls of the domain
    this.reels = new SlotMachine({ title: false, spins: [0, 1, 2].map((r) => ({ t0: 1.5, t1: 99, target: 0, speed: 24 + r * 3 })) });
    this.reels.frame.visible = false; this.reels.marquee.mesh.visible = false; this.reels.lever.visible = false;
    this.reels.group.scale.setScalar(4.2); this.reels.group.position.set(0, -6, -150);
    this.add(this.reels.group);
    setU(this.reels.group, 'uTint', '#06301a'); setU(this.reels.group, 'uTintMix', 0.82);
    this.led = new Led7('8:88', { on: '#2bff88', off: '#062a14', bright: 2.6 });
    this.led.mesh.scale.setScalar(0.8); this.led.mesh.position.set(0, 12.8, -1);
    this.add(this.led.mesh);
    this.ledFrame = this.voxels(rectPath(this.led.width * 0.8 + 4, 9, 0.9).map(([x, y]) => ({ x, y, z: 0, sx: 0.7, sy: 0.7, sz: 0.7, c: col('#ffc21f'), g: 0.8 })), { pos: [0, 12.8, -1.6], seed: 21 });
    this.mc = this.light(magicCircle({ r: 13, t0: 1.72, dur: 0.85, color: '#2bff88', color2: '#ffc21f', n: 7, m: 3, ticks: 48, runes: 14 }));
    this.mc.group.position.set(0, 3, -9);
    this.mc2 = this.light(magicCircle({ r: 24, t0: 1.9, dur: 1.0, color: '#ffc21f', color2: '#2bff88', n: 9, m: 4, ticks: 72, runes: 18, width: 0.22 }));
    this.mc2.group.position.set(0, 3, -26);
    this.balls = new CubeCloud(70, ['#e5e7eb', '#ffffff', '#cbd5e1'], { seed: 23, glow: 0.35, geometry: new THREE.SphereGeometry(0.5, 10, 8) });
    this.add(this.balls.mesh);
    const R = rng(24);
    this.bl = Array.from({ length: 70 }, () => [(R() - 0.5) * 70, R(), -14 - R() * 50, 20 + R() * 25, 0.9 + R() * 0.9, (R() - 0.5) * 8]);
    this.rise = new Field(110, ['#2bff88', '#ffc21f', '#a7f3d0'], { box: [70, 80, 50], center: new THREE.Vector3(0, 0, -25), vel: 12, size: 0.28, glow: 1.1, seed: 25 });
    this.add(this.rise.mesh);
    this.A = this.stack('L2', [
      { words: ['CUATRO'], size: 0.31, style: 'hakariKey', key: true, anim: 'slam' },
      { words: ['MINUTOS'], size: 0.26, style: 'hakari' },
      { words: ['ONCE'], size: 0.42, style: 'hakariKey', key: true, anim: 'slam' },
      { words: ['SEGUNDOS'], size: 0.235, style: 'hakari' },
    ], { pos: [0, 7.6, 0] });
    const tsty = { top: '#ffffff', bottom: '#2bff88', outline: '#011a0c', shine: 0.4, glow: 0.3 };
    this.title = [this.overlay('EXPANSIÓN', { style: tsty, y: 0.37, size: 0.05, fill: 0.8 }), this.overlay('DE DOMINIO', { style: tsty, y: 0.315, size: 0.036, fill: 0.7, seed: 778 })];
  }
  update(t) {
    this.camPath(t, [
      [1.5, [0, 2, 22], [0, 6, -10], 0.7],
      [2.25, [0, 5.5, 47], [0, 5.2, 0], 0.0, 'x'],
      [3.0, [-1.5, 5.5, 44], [0, 5.2, 0], 0.03, 's'],
      [3.8, [1.5, 5.5, 41], [0, 5.2, 0], -0.05, 's'],
    ], { hand: 0.35, seed: 3 });
    super.update(t);
    this.A.update(t, this.beat);
    const bp = this.beat.pulse(t, 7);
    this.reels.update(t);
    this.bg.u.uRayRot.value = -t * 0.9;
    this.bg.u.uCenter.value.set(0.5, 0.62);
    // LED: 4: -> 4:11 -> countdown
    let s = '    ';
    if (t >= 1.56) s = '4:  ';
    if (t >= 2.26) s = '4:11';
    if (t >= 2.95) { const n = 251 - Math.floor((t - 2.95) / 0.267); s = `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; }
    this.led.update(s);
    const on = t >= 1.56 ? 1 : 0;
    this.led.mesh.scale.setScalar(0.8 * (1 + 0.08 * bp) * (0.2 + 0.8 * popS(t, 1.56, 0.25)));
    this.ledFrame.visible = on > 0;
    this.mc.group.rotation.z = t * 0.5; this.mc2.group.rotation.z = -t * 0.25;
    this.mc.group.scale.setScalar(1 + 0.05 * bp);
    this.bl.forEach(([x, y0, z, sp, s2, vx], i) => {
      const H = 80, y = 40 - ((y0 * H + t * sp) % H);
      this.balls.set(i, x + vx * Math.sin(t * 2 + i), y, z, s2);
    });
    this.balls.done();
    this.rise.update(t);
    typeOn(this.title[0], t, 1.82, 0.35, 3.45); typeOn(this.title[1], t, 2.05, 0.35, 3.45);
    this.bg.u.uBright.value = 0.15 + 0.85 * smooth(1.45, 2.0, t);
  }
}

// ------------------------------------------------------------------ H3: revolver (ruleta rusa)
export class Revolver extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#080204', mid: '#24050d', bottom: '#4a0a1a', midPos: 0.5, stars: 0.12, bands: 0.1, bandCount: 14, rayA: '#5a0b1c' } });
    const loads = [3.78, 4.12, 4.31, 4.89, 5.12, 6.86];
    this.cyl = new Cylinder({ load: loads, clicks: loads.slice(0, 5).map((x) => x + 0.14), spinT: 7.5, spinEnd: 8.35 });
    this.cyl.group.position.set(0, -1.5, -7);
    this.add(this.cyl.group);
    // ring of sparks around the cylinder
    this.sparks = new Burst(120, ['#ffc21f', '#fff1b8', '#ff6a2b'], { t0: 7.52, speed: 38, drag: 2.4, gravity: 6, life: 1.0, size: 0.4, origin: new THREE.Vector3(0, -1.5, -5), flat: 0.4, spin: 10, seed: 31, glow: 1.2, ring: 1 });
    this.add(this.sparks.mesh);
    this.smoke = new Field(60, ['#3b0a14', '#5a0b1c', '#2a0710'], { box: [60, 70, 30], center: new THREE.Vector3(0, 0, -30), vel: 3, size: 1.6, glow: 0.05, seed: 32, sway: 2 });
    this.add(this.smoke.mesh);
    this.A = this.stack('L3', [
      { words: ['SOY'], size: 0.3, style: 'hakari', anim: 'pop' },
      { words: ['DE', 'LOS', 'QUE'], size: 0.18, style: 'white' },
      { words: ['USA'], size: 0.42, style: 'hakariKey', key: true, anim: 'slam' },
    ], { pos: [0, 17, 0] });
    this.B = this.stack('L4', [
      { words: ['EL', 'CARGADOR'], size: 0.17, style: 'white' },
      { words: ['ENTERO'], size: 0.36, style: 'hakari', anim: 'slam' },
    ], { pos: [0, 16, 0] });
    this.C = this.stack('L4', [
      { words: ['DE', 'LA'], size: 0.2, style: 'white' },
      { words: ['RULETA'], size: 0.3, style: 'jackpot', key: true },
      { words: ['RUSA'], size: 0.44, style: 'jackpot', key: true, anim: 'slam' },
    ], { pos: [0, 18, 0] });
  }
  update(t) {
    this.camPath(t, [
      [3.6, [0, 6, 58], [0, 4.5, 0], -0.08],
      [4.4, [0, 4.5, 50], [0, 4.5, 0], 0.02, 'o'],
      [5.9, [1.5, 4.5, 47], [0, 4.5, 0], -0.03, 's'],
      [6.1, [-1, 4, 50], [0, 4.2, 0], 0.03, 'q'],
      [7.05, [-1.5, 4, 47], [0, 4.2, 0], -0.02, 's'],
      [7.2, [1, 4.5, 50], [0, 4.5, 0], 0.02, 'q'],
      [7.75, [0, 4.5, 47], [0, 4.5, 0], 0.05, 's'],
      [8.3, [0, 4.5, 44], [0, 4.5, 0], -0.3, 'i'],
    ], { hand: 0.3, seed: 5 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 5.98, exitStyle: 'explode', force: 30 });
    this.B.update(t, this.beat, { exitAt: 7.08, exitStyle: 'explode', force: 30 });
    this.C.update(t, this.beat);
    this.cyl.update(t);
    this.cyl.group.scale.setScalar(1 + 0.04 * this.beat.pulse(t, 8));
    this.sparks.update(t);
    this.smoke.update(t);
    this.bg.u.uMode.value = t > 7.5 ? 2 : 0;
  }
}

// ------------------------------------------------------------------ H4: royal flush
export class Poker extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 1, rays: 18, rayA: '#0c3a21', rayB: '#06210f', stars: 0.15, bands: 0, vignette: 0.85 } });
    chipRain(this, { n: 12, z: -18, d: 30, w: 50, h: 70, speed: 11, seed: 42 });
    // the hand: 10 J Q K A of hearts, dealt one per word
    const ranks = ['10', 'J', 'Q', 'K', 'A'];
    const times = [8.74, 8.89, 9.48, 9.71, 9.97];
    this.cards = ranks.map((rk, i) => {
      const g = cardGroup(rk, HEART_RED, { rankColor: '#d6123a', back: '#14532d', backDot: '#ffc21f', backLine: '#2bff88', seed: 50 + i, suitScale: rk === 'A' ? 0.36 : 0.26 });
      g.scale.setScalar(1.12);
      this.add(g);
      g.traverse((c) => c.isInstancedMesh && this.fogify(c));
      const th = (i - 2) * 0.2;
      return { g, t0: times[i] - 0.06, th, x: Math.sin(th) * 12, y: -15 + Math.cos(th) * 12 };
    });
    this.ace = this.cards[4];
    this.aceGlow = this.light(new GlowField([{ p: [0, 0, 1], c: '#ffd23f', s: 220, spike: 1, k: 1.3, t0: 9.95 }], { scale: 40, pop: 3 }));
    this.A = this.stack('L5', [
      { words: ['SI', 'ACEPTAS'], size: 0.19, style: 'white' },
      { words: ['ESO', 'SIN'], size: 0.25, style: 'hakari' },
      { words: ['EXCUSA'], size: 0.31, style: 'hakariKey', key: true, anim: 'slam' },
    ], { pos: [0, 15, 0] });
    this.burst = new Burst(160, ['#ffc21f', '#ff2e4c', '#ffffff', '#2bff88'], { t0: 9.97, speed: 40, drag: 2.2, gravity: 14, life: 1.3, size: 0.5, origin: new THREE.Vector3(4, -3, 2), flat: 0.5, seed: 43, glow: 0.5 });
    this.add(this.burst.mesh);
  }
  portal(t) { this.ace.g.updateMatrixWorld(); return this.project(this.ace.g.getWorldPosition(new THREE.Vector3()), 3.5); }
  update(t) {
    this.camPath(t, [
      [7.9, [0, 2, 70], [0, 4, 0], 0.2],
      [8.5, [0, 3, 47], [0, 4, 0], 0, 'x'],
      [9.6, [-1.5, 2.5, 44], [0, 4, 0], 0.03, 's'],
      [10.25, [3.5, 0, 30], [4, -1, 0], -0.05, 'i'],
    ], { hand: 0.3, seed: 7 });
    super.update(t);
    this.A.update(t, this.beat);
    for (const c of this.cards) {
      const k = clamp((t - c.t0) / 0.32), e = easeOutCubic(k);
      c.g.visible = t >= c.t0;
      c.g.position.set(lerp(0, c.x, e), lerp(-30, c.y, e), 2 + (c === this.ace ? 0.6 : 0));
      c.g.rotation.set(0, Math.PI * (1 - e), -c.th + (1 - e) * 1.2);
      const big = c === this.ace ? 1 + 0.25 * popS(t, 9.97, 0.3) : 1;
      c.g.scale.setScalar(1.12 * big * (1 + 0.03 * this.beat.pulse(t, 9)));
    }
    this.ace.g.updateMatrixWorld();
    const ap = this.ace.g.getWorldPosition(new THREE.Vector3());
    this.aceGlow.mesh.position.copy(ap);
    this.burst.update(t);
  }
}

// ------------------------------------------------------------------ H5: "MUSA" written in stars
export class Musa extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 3, top: '#03010f', mid: '#120836', bottom: '#2a0b4a', midPos: 0.45, stars: 0.55, starBright: 1.3, bands: 0.04, neb: 0.75, nebA: '#4c1d95', nebB: '#be185d' } });
    starSky(this, { n: 380, r: 170, seed: 51 });
    const R = rng(52);
    this.bgCons = [];
    for (let i = 0; i < 6; i++) {
      const geo = randomConstellation(R, 6 + Math.floor(R() * 4), 9);
      const c = new Constellation({ geo, t0: 10.2 + i * 0.25, dur: 0.9, scale: 1.6, color: i % 2 ? '#8b5cf6' : '#38bdf8', starColor: '#e0e7ff', lineW: 0.08, starSize: 30, lineK: 0.55, starK: 1.0, pos: [(i % 3 - 1) * 46 + (R() - 0.5) * 10, (i < 3 ? 34 : -30) + (R() - 0.5) * 8, -70 - R() * 30] });
      this.light(c); this.bgCons.push(c);
    }
    // Hakari's star (green) and Kirara's star (pink) get connected
    this.duo = this.light(new GlowField([
      { p: [-9, 19.5, -4], c: '#2bff88', s: 120, spike: 1, k: 1.5, t0: 10.7 },
      { p: [9, 19.5, -4], c: '#ff5fd0', s: 120, spike: 1, k: 1.5, t0: 10.95 },
    ], { scale: 40, pop: 3, twinkle: 0.15 }));
    this.beam = this.light(new LineField([{ a: [-9, 19.5, -4], b: [9, 19.5, -4], c: '#ffe0fb', w: 1, k: 1.3, t0: 11.27, d: 0.35 }], { width: 0.3 }));
    this.A = this.stack('L6', [
      { words: ['TÚ'], size: 0.36, style: 'hakari', anim: 'pop' },
      { words: ['ERES', 'MI'], size: 0.26, style: 'white' },
    ], { pos: [0, 14, 0] });
    this.musa = this.light(new Constellation({ text: 'MUSA', t0: 11.66, dur: 0.38, scale: 0.75, color: '#ff7ae0', starColor: '#ffffff', lineW: 0.42, starSize: 64, lineK: 2.0, starK: 2.0, pop: 3, pos: [0, 1.2, 0] }));
    this.comets = new Comets(this, [
      { t0: 10.3, from: [-60, 40, -50], dir: [1, -0.45, 0], speed: 90, len: 18, c: '#ffe0fb' },
      { t0: 11.1, from: [55, 30, -60], dir: [-1, -0.5, 0], speed: 80, len: 14, c: '#c4b5fd' },
      { t0: 11.8, from: [-50, 10, -40], dir: [1, 0.2, 0], speed: 110, len: 22, c: '#ffffff' },
    ]);
    this.dust = new Field(90, ['#ffd6f5', '#c4b5fd', '#ffffff'], { box: [60, 70, 40], center: new THREE.Vector3(0, 0, -20), vel: -3, size: 0.18, glow: 1.4, seed: 53, sway: 1.5 });
    this.add(this.dust.mesh);
  }
  update(t) {
    this.camPath(t, [
      [10.1, [0, 26, 58], [0, 15, 0], -0.12],
      [10.8, [0, 12, 44], [0, 9.5, 0], 0.0, 'o'],
      [11.6, [0, 9, 41], [0, 8.2, 0], 0.02, 's'],
      [12.0, [0, 8.5, 40.5], [0, 8, 0], -0.02, 'q'],
      [12.6, [0, 8.5, 38], [0, 8, 0], 0.03, 's'],
    ], { hand: 0.3, seed: 9 });
    super.update(t);
    this.A.update(t, this.beat);
    this.comets.update(t);
    this.dust.update(t);
    const bp = this.beat.pulse(t, 7);
    this.musa.group.scale.setScalar(1 + 0.05 * bp);
  }
}

// ------------------------------------------------------------------ H6: dice (todo es más divertido)
export class Dados extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 1, rays: 16, rayA: '#4c1d95', rayB: '#1e0640', stars: 0.2, bands: 0, vignette: 0.6 } });
    this.dice = [
      { m: diceMesh({ body: '#f6fff9', pip: '#0f9d58', one: '#0f9d58', seed: 61 }), side: -1, face: 6, t0: 12.58, land: 13.02 },
      { m: diceMesh({ body: '#fff6fb', pip: '#e11d74', one: '#e11d74', seed: 62 }), side: 1, face: 6, t0: 12.62, land: 13.06 },
    ];
    for (const d of this.dice) this.add(d.m);
    slab(this, { w: 90, h: 50, d: 2, c: '#0b3d22', pos: [0, -9, -10], rot: [-Math.PI / 2 + 0.06, 0, 0], specks: 200, seed: 63 });
    this.confetti = new Burst(260, ['#ffd23f', '#ff2e6e', '#2bff88', '#38e8ff', '#ffffff', '#c084fc'], { t0: 13.95, speed: 46, drag: 2.0, gravity: 16, life: 1.6, size: 0.55, origin: new THREE.Vector3(0, -7, -4), flat: 0.3, spin: 10, seed: 64, glow: 0.25 });
    this.add(this.confetti.mesh);
    this.chipBurst = [];
    const R = rng(65);
    for (let i = 0; i < 10; i++) {
      const m = chipMesh(['#2bff88', '#ff5fd0', '#ffc21f', '#38e8ff', '#ffffff'][i % 5], { r: 6, seed: 66 + i });
      m.scale.setScalar(0.3 + R() * 0.15); this.add(m);
      this.chipBurst.push({ m, vx: (R() - 0.5) * 34, vy: 22 + R() * 16, vz: R() * 12, r: R() * 6 });
    }
    this.A = this.stack('L7', [
      { words: ['SI', 'ESTAMOS'], size: 0.19, style: 'white' },
      { words: ['JUNTOS'], size: 0.31, style: 'kiraraKey', key: true, anim: 'slam' },
      { words: ['TODO', 'ES', 'MÁS'], size: 0.17, style: 'hakari' },
      { words: ['DIVERTIDO'], size: 0.21, style: 'gold', key: true, anim: 'slam' },
    ], { pos: [0, 16, 0] });
  }
  update(t) {
    this.camPath(t, [
      [12.4, [0, 6, 62], [0, 5, 0], 0.15],
      [13.0, [0, 5, 46], [0, 5.5, 0], 0, 'x'],
      [13.9, [1.5, 5, 44], [0, 5.5, 0], -0.03, 's'],
      [14.6, [-1, 5, 41], [0, 5.5, 0], 0.04, 's'],
    ], { hand: 0.3, seed: 11 });
    super.update(t);
    this.A.update(t, this.beat);
    for (const d of this.dice) {
      const k = clamp((t - d.t0) / (d.land - d.t0));
      const x0 = d.side * 30, x1 = d.side * 5.2;
      let y = lerp(18, -4.5, k) + Math.sin(k * Math.PI) * 10;
      // second hop on DIVERTIDO
      const h = t - 13.92;
      if (h > 0 && h < 0.45) y += Math.sin((h / 0.45) * Math.PI) * 3.2;
      if (t > d.land) { const b = t - d.land; y += Math.abs(Math.sin(b * 14)) * 2.2 * Math.exp(-b * 7); }
      d.m.visible = t >= d.t0;
      d.m.position.set(lerp(x0, x1, easeOutCubic(k)), y, -1.5);
      const f = DICE_FACE[d.face], e = 1 - easeOutCubic(clamp((t - d.t0) / (d.land - d.t0 + 0.25)));
      const hopSpin = h > 0 && h < 0.6 ? Math.sin((h / 0.6) * Math.PI) * 0.6 * d.side : 0;
      d.m.rotation.set(f[0] + e * Math.PI * 4 * d.side + 0.25, f[1] + e * Math.PI * 6 - 0.35 * d.side, f[2] + e * Math.PI * 2 + hopSpin);
      d.m.scale.setScalar(1.05 * (1 + 0.05 * this.beat.pulse(t, 9)));
    }
    this.confetti.update(t);
    const hb = t - 13.95;
    for (const c of this.chipBurst) {
      c.m.visible = hb > 0 && hb < 1.6;
      c.m.position.set(c.vx * hb, -5 + c.vy * hb - 20 * hb * hb, c.vz * hb);
      c.m.rotation.set(c.r + hb * 8, hb * 5, 0);
    }
    this.bg.u.uRayRot.value = t * 0.4;
    this.bg.u.uCenter.value.set(0.5, 0.3);
  }
}

// ------------------------------------------------------------------ H7: a whole day inside the casino
export class CasinoDia extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#3aa0ff', mid: '#ffb86b', bottom: '#ff7a59', midPos: 0.35, stars: 0.5, starBright: 0, bands: 0.06, bandCount: 10 }, fog: ['#2a0f52', 90, 260] });
    const R = rng(71);
    const { bvox, wvox } = buildCity({ rng: R, count: 70, x0: -90, x1: 90, z0: -50, depth: 110, ground: -16, maxH: 46, lit: 0.55 });
    this.city = this.voxels(bvox, { seed: 72, edge: 0.4 });
    this.windows = this.voxels(wvox, { seed: 73 });
    // casino facade
    const f = [];
    const C = (h) => col(h);
    f.push({ x: 0, y: -2, z: -32, sx: 46, sy: 28, sz: 6, c: C('#2a0a3a'), g: 0.02 });
    f.push({ x: 0, y: 14, z: -32, sx: 34, sy: 6, sz: 6, c: C('#3b0a4a'), g: 0.02 });
    f.push({ x: 0, y: 19, z: -32, sx: 20, sy: 5, sz: 6, c: C('#4a0d5a'), g: 0.02 });
    for (let i = -2; i <= 2; i++) if (i) f.push({ x: i * 8, y: -6, z: -28.8, sx: 0.6, sy: 18, sz: 0.5, c: C(i % 2 ? '#ffc21f' : '#ff5fd0'), g: 0.35 });
    for (let i = 0; i < 9; i++) f.push({ x: -16 + i * 4, y: -13.5, z: -28.7, sx: 2.2, sy: 3, sz: 0.4, c: C('#ffe68a'), g: 0.25 });
    f.push({ x: 0, y: -11, z: -28.6, sx: 9, sy: 9, sz: 0.4, c: C('#ffd75e'), g: 0.8 });
    f.push({ x: 0, y: -11, z: -28.5, sx: 10.4, sy: 10.4, sz: 0.3, c: C('#b45309'), g: 0.1 });
    f.push({ x: 0, y: -16.4, z: -24, sx: 16, sy: 0.6, sz: 10, c: C('#b91c1c'), g: 0.2 });
    this.facade = this.voxels(f, { seed: 74, edge: 0.3 });
    this.bulbs = new Marquee(rectPath(40, 13, 1.4).map(([x, y]) => [x, y + 6, -28.4]), { colors: ['#ffd23f', '#ff5fd0', '#ffffff'], speed: 12, size: 0.7 });
    this.add(this.bulbs.mesh);
    this.sun = this.sprite(SUN, { pos: [-14, 30, -120], scale: 1.3, depth: 1.5, puff: 0.6, seed: 75 });
    this.moon = this.sprite(circleSprite(10, { c: '#ffeab0', g: 0.14 }, { hi: { c: '#fff8e0', g: 0.25 }, shade: { c: '#e0b86e', g: 0.06 } }), { pos: [16, -20, -120], scale: 1.2, depth: 1, puff: 0.6, seed: 76 });
    this.A = this.stack('L8', [
      { words: ['HASTA', 'UN'], size: 0.22, style: 'white' },
      { words: ['DÍA', 'ENTERO'], size: 0.19, style: 'hakari' },
      { words: ['DENTRO', 'DEL'], size: 0.19, style: 'white' },
    ], { pos: [0, 31, -12] });
    this.B = this.stack('L8', [{ words: ['CASINO'], size: 0.55, style: 'gold', key: true, anim: 'slam', depth: 4 }], { pos: [0, 9.6, -27] });
    this.day = { top: ['#3aa0ff', '#ff7a59', '#06021a'], mid: ['#ffb86b', '#ff5f8f', '#2a0f52'], bot: ['#ff7a59', '#7c1d6f', '#ff3d7f'] };
    this.tmpA = new THREE.Color(); this.tmpB = new THREE.Color();
  }
  portal() { return this.project(new THREE.Vector3(0, -11, -28.6), 5); }
  sky(key, k) {
    const s = this.day[key];
    const i = Math.min(1, Math.floor(k * 2)), f = k * 2 - i;
    return this.tmpA.set(s[i]).lerp(this.tmpB.set(s[Math.min(2, i + 1)]), clamp(f)).clone();
  }
  update(t) {
    this.camPath(t, [
      [14.3, [0, 34, 40], [0, 34, -60], 0.1],
      [14.75, ...this.frame(this.A, 42, { up: 0.05 }), 0, 'o'],
      [15.65, ...this.frame(this.A, 39, { x: -1.5, up: 0.05 }), -0.03, 's'],
      [16.12, [0, 4, 14], [0, 4.5, -27], 0.02, 'q'],
      [16.7, [0, -5, -6], [0, -9, -30], 0.0, 'i'],
    ], { hand: 0.3, seed: 13 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 15.98, exitStyle: 'shrink' });
    this.B.update(t, this.beat);
    const k = smooth(14.5, 16.0, t);
    this.bg.u.uC0.value.copy(this.sky('top', k)); this.bg.u.uC1.value.copy(this.sky('mid', k)); this.bg.u.uC2.value.copy(this.sky('bot', k));
    this.bg.u.uStarBright.value = smooth(15.3, 16.0, t) * 1.4;
    const a = lerp(0.2, Math.PI - 0.2, k);
    this.sun.position.set(-Math.cos(a) * 10 - 8, 40 - k * 75, -120);
    this.moon.position.set(14, -30 + smooth(15.2, 16.2, t) * 62, -120);
    setU(this.windows, 'uGlowAdd', smooth(15.0, 15.9, t) * 1.2 - 0.6);
    this.bulbs.update(t, this.beat.pulse(t, 8) * 1.5);
  }
}

// ------------------------------------------------------------------ H8: coin flip (¿quieres estar conmigo?)
export class Moneda extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#08020f', mid: '#2a0a24', bottom: '#4a0d2a', midPos: 0.45, stars: 0.3, bands: 0.08, bandCount: 12 }, fog: ['#1a0716', 60, 200] });
    casinoHall(this, { seed: 81, floorY: -18, carpetA: '#4a0a14', carpetB: '#5c0d1a', dots: ['#ffc21f', '#ff5fd0'], tops: ['#ff5fd0', '#ffc21f', '#b794ff'] });
    this.coin = new THREE.Group();
    const face = chipMesh('#ffc21f', { r: 9, stripe: '#fff1b8', dark: '#b45309', center: '#ffd75e', depth: 1.8, seed: 82 });
    this.coin.add(face);
    const heart = this.sprite(heartColored('#ff2e6e', '#a3123a'), { scale: 0.42, depth: 1.2, puff: 0.5, parent: this.coin, pos: [0, 0, 1.1], seed: 83 });
    const star = this.sprite(star5('#b794ff', '#ffffff', 0.6), { scale: 0.5, depth: 1.2, puff: 0.5, parent: this.coin, pos: [0, 0, -1.1], rot: [0, Math.PI, 0], seed: 84 });
    this.add(this.coin);
    face.material && this.fogify(face);
    this.coinGlow = this.light(new GlowField([{ p: [0, 0, 0], c: '#ffd23f', s: 260, spike: 1, k: 0.9, t0: 18.2 }], { scale: 40, pop: 2.5 }));
    this.A = this.stack('L9', [
      { words: ['¿QUIERES'], size: 0.24, style: 'hakari' },
      { words: ['ESTAR'], size: 0.34, style: 'white' },
      { words: ['CONMIGO?'], size: 0.24, style: 'kiraraKey', key: true, anim: 'slam' },
    ], { pos: [0, 17, 0] });
    this.sparkle = new Burst(90, ['#ffd23f', '#fff1b8', '#ff5fd0'], { t0: 18.22, speed: 30, drag: 2.5, gravity: 4, life: 1.1, size: 0.35, origin: new THREE.Vector3(0, -5, 2), flat: 0.6, seed: 85, glow: 1.0 });
    this.add(this.sparkle.mesh);
  }
  coinPos(t) {
    const a = 17.1, b = 18.22;
    if (t < a) return new THREE.Vector3(0, -24, 2);
    if (t < b) { const k = (t - a) / (b - a); return new THREE.Vector3(0, lerp(-22, -5, k) + Math.sin(k * Math.PI) * 18, 2); }
    return new THREE.Vector3(0, -5 + Math.sin((t - b) * 3) * 0.4, 2);
  }
  portal(t) { return this.project(this.coinPos(t), 4); }
  update(t) {
    this.camPath(t, [
      [16.5, [0, 18, 62], [0, 12, 0], -0.1],
      [17.15, ...this.frame(this.A, 46, { y: -4, up: 0.14 }), 0, 'x'],
      [18.2, ...this.frame(this.A, 44, { y: -5, x: 1.2, up: 0.14 }), 0.02, 's'],
      [19.3, [0, -3.5, 26], [0, -4.5, 0], -0.04, 'io'],
    ], { hand: 0.3, seed: 15 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 18.78, exitStyle: 'shrink' });
    const p = this.coinPos(t);
    this.coin.position.copy(p);
    this.coinGlow.mesh.position.copy(p);
    const a = 17.1, b = 18.22;
    let rx = 0;
    if (t > a && t < b) rx = (t - a) * 26;
    else if (t >= b) rx = Math.round((b - a) * 26 / (Math.PI * 2)) * Math.PI * 2 + Math.sin((t - b) * 20) * 0.25 * Math.exp(-(t - b) * 5);
    this.coin.rotation.set(rx, Math.sin(t * 1.5) * 0.15, 0);
    this.coin.scale.setScalar(0.62 * (1 + 0.05 * this.beat.pulse(t, 9)));
    this.sparkle.update(t);
  }
}
