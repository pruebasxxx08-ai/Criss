// Second chorus (40.23 - 58.2 s): both powers together.
// Z1 a wheel of fortune made of constellations -> Z2 vinyl record + flying notes -> Z3 DOMAIN CLASH (green vs pink)
// -> Z4 "CONSTELACIÓN" drawn across the sky -> Z5 slot machine of hearts (jackpot = conexión) -> Z6 final title
import * as THREE from 'three';
import { World, setU } from './base.js';
import { chipRain, starSky, typeOn, popS, Comets, Lightning } from './kit.js';
import { skyFigures, note } from './kirara.js';
import { SlotMachine, Led7, seven, star5, CHERRY, BELL, GEM } from '../magia/casino.js';
import { DomainSphere, magicCircle, celestialSphere } from '../magia/dominio.js';
import { Constellation, heartGeo, starText } from '../magia/constelacion.js';
import { GlowField, LineField, circleSegs } from '../magia/glow.js';
import { heartColored } from '../sprites.js';
import { CubeCloud, Burst, Field } from '../particles.js';
import { col } from '../voxel.js';
import { rng, clamp, smooth, lerp, easeOutCubic, easeInCubic, easeInOutCubic, easeOutBack } from '../util.js';

// ------------------------------------------------------------------ Z1: wheel of fortune made of constellations
export class Zodiaco extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 3, top: '#02020f', mid: '#0c0a35', bottom: '#2a0b46', midPos: 0.5, stars: 0.6, starBright: 1.3, bands: 0.03, neb: 0.75, nebA: '#1e40af', nebB: '#be185d' } });
    starSky(this, { n: 320, r: 160, seed: 161 });
    this.wheelG = new THREE.Group(); this.wheelG.position.set(0, -2, -2); this.add(this.wheelG);
    const segs = [
      ...circleSegs(9, 80, { c: '#ffd23f', k: 1.3, t0: 40.0, dur: 0.35, w: 1.3 }),
      ...circleSegs(8.3, 80, { c: '#b794ff', k: 1.0, t0: 40.05, dur: 0.35 }),
      ...circleSegs(2.6, 40, { c: '#ffd23f', k: 1.2, t0: 40.1, dur: 0.3 }),
    ];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + Math.PI / 2 + Math.PI / 12; segs.push({ a: [Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0], b: [Math.cos(a) * 8.3, Math.sin(a) * 8.3, 0], c: '#c4b5fd', k: 0.9, t0: 40.1 + i * 0.02, d: 0.15, w: 0.8 }); }
    this.light(new LineField(segs, { width: 0.2 }), this.wheelG);
    const glyphs = ['♥', '★', '7', 'A', 'K', '★', '♥', '7', 'Q', '★', 'J', '7'];
    const cols = ['#ff5fd0', '#ffd23f', '#2bff88', '#38e8ff', '#b794ff', '#ffd23f'];
    this.figs = glyphs.map((gch, i) => {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 2;
      const c = new Constellation({ text: gch, t0: 40.0 + i * 0.035, dur: 0.18, scale: 0.36, color: i === 0 ? '#ff5fd0' : cols[i % cols.length], starColor: '#ffffff', lineW: 0.34, starSize: 34, lineK: 1.5, starK: 1.5, pos: [Math.cos(a) * 5.7, Math.sin(a) * 5.7, 0.2] });
      c.group.rotation.z = a - Math.PI / 2;
      this.light(c, this.wheelG);
      return c;
    });
    this.hub = this.light(new GlowField([{ p: [0, 0, 0.3], c: '#ffd23f', s: 150, spike: 1, k: 1.2 }], { scale: 40, pop: 0 }), this.wheelG);
    this.pointer = this.voxels([0, 1, 2, 3].flatMap((r) => Array.from({ length: 4 - r }, (_, k) => ({ x: (k - (3 - r) / 2) * 0.9, y: r * 0.9, z: 0, sx: 0.9, sy: 0.9, sz: 0.9, c: col(r ? '#ffd23f' : '#ffffff'), g: 0.8 }))), { pos: [0, 7.6, -1.6], seed: 162 });
    this.pointer.rotation.z = Math.PI;
    this.ring = this.light(new LineField(circleSegs(34, 120, { c: '#7c3aed', k: 0.7, t0: 40.0, dur: 0.8, w: 1 }), { width: 0.35 }));
    this.ring.mesh.position.set(0, 0, -40); this.ring.mesh.rotation.set(1.1, 0.3, 0);
    this.win = this.light(new GlowField([{ p: [0, 5.7, 0.5], c: '#ff5fd0', s: 320, spike: 1, k: 1.3, t0: 42.87 }], { scale: 40, pop: 3 }), this.wheelG);
    this.burst = new Burst(180, ['#ff5fd0', '#ffffff', '#ffd6f5', '#ffd23f'], { t0: 42.87, speed: 46, drag: 2.2, gravity: 4, life: 1.3, size: 0.4, origin: new THREE.Vector3(0, 3.7, -1), flat: 0.8, seed: 163, glow: 1.0 });
    this.add(this.burst.mesh);
    this.A = this.stack('L19', [
      { words: ['LA', 'SUERTE'], size: 0.21, style: 'kirara' },
      { words: ['GIRA'], size: 0.5, style: 'gold', key: true, anim: 'slam' },
    ], { pos: [0, 18.5, 0] });
    this.B = this.stack('L20', [
      { words: ['CUANDO'], size: 0.29, style: 'kirara' },
      { words: ['ESTÁS'], size: 0.33, style: 'white' },
      { words: ['AQUÍ'], size: 0.46, style: 'kiraraKey', key: true, anim: 'slam' },
    ], { pos: [0, 20, 0] });
  }
  theta(t) {
    const t0 = 40.23, T = 42.87 - t0, w0 = 10;
    if (t < t0) return -w0 * T / 2 - w0 * (t0 - t);
    if (t < t0 + T) { const r = T - (t - t0); return -(w0 / (2 * T)) * r * r; }
    const d = t - t0 - T;
    return Math.sin(d * 22) * 0.06 * Math.exp(-d * 6);
  }
  update(t) {
    this.camPath(t, [
      [40.1, [0, 3, 32], [0, 1, 0], 0.4],
      [40.6, [0, 4.5, 52], [0, 4, 0], 0, 'x'],
      [41.2, [-12, 5, 48], [0, 4, 0], 0.05, 'io'],
      [41.9, [10, 5, 49], [0, 4, 0], -0.05, 'io'],
      [43.0, [0, 4.5, 47], [0, 4, 0], 0, 's'],
      [43.8, [0, 4.5, 46], [0, 4, 0], 0, 's'],
      [44.55, [0, 3, 22], [0, 2.5, -2], 0.1, 'i'],
    ], { hand: 0.3, seed: 41 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 41.7, exitStyle: 'explode', force: 35 });
    this.B.update(t, this.beat, { exitAt: 43.75, exitStyle: 'explode', force: 35 });
    this.wheelG.rotation.z = this.theta(t);
    const k = popS(t, 42.87, 0.3);
    this.figs[0].group.scale.setScalar(t > 42.87 ? 1 + 0.6 * k : 1);
    this.ring.mesh.rotation.z = t * 0.3;
    this.burst.update(t);
  }
}

// ------------------------------------------------------------------ Z2: vinyl record + flying notes
export class Vinilo extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 1, rays: 18, rayA: '#4a1240', rayB: '#14031a', stars: 0.3, bands: 0, vignette: 0.8 } });
    this.tilt = new THREE.Group(); this.tilt.position.set(0, -5, -6); this.tilt.rotation.x = -1.0; this.add(this.tilt);
    this.disc = new THREE.Group(); this.tilt.add(this.disc);
    const v = [];
    for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) {
      const d = Math.hypot(x, y); if (d > 12.4) continue;
      let c = '#0d0d14', g = 0.02;
      if (d < 4.2) { c = d < 0.9 ? '#e5e7eb' : '#ff5fd0'; g = d < 0.9 ? 0.4 : 0.25; }
      else if (d < 4.9) c = '#1f1f2b';
      else if (Math.round(d * 1.5) % 3 === 0) c = '#2a2a3a';
      v.push({ x, y, z: 0, sx: 1, sy: 1, sz: d < 0.9 ? 2.4 : 0.8, c: col(c), g });
    }
    this.voxels(v, { parent: this.disc, seed: 171, edge: 0.15 });
    this.sprite(star5('#ffd23f', '#ffffff', 0.5), { parent: this.disc, pos: [0, 0, 0.7], scale: 0.24, depth: 1, puff: 0.4, seed: 172 });
    // sheen: two lighter wedges that do NOT spin (light reflection)
    const sh = [];
    for (let r = 5.5; r < 12; r += 1) for (const s of [-1, 1]) sh.push({ x: s * r * 0.7, y: s * r * 0.7, z: 0.5, sx: 1.1, sy: 1.1, sz: 0.1, c: col('#6b6b85'), g: 0.15 });
    this.voxels(sh, { parent: this.tilt, seed: 173 });
    const arm = [];
    for (let i = 0; i < 12; i++) arm.push({ x: 13.5 - i * 0.75, y: 10 - i * 0.62, z: 1.8, sx: 0.8, sy: 0.8, sz: 0.6, c: col('#d1d5db'), g: 0.15 });
    arm.push({ x: 13.6, y: 10.1, z: 1.4, sx: 2.6, sy: 2.6, sz: 1.6, c: col('#6b7280'), g: 0.05 }, { x: 4.6, y: 2.6, z: 1.4, sx: 1.6, sy: 2.4, sz: 1, c: col('#ff5fd0'), g: 0.4 });
    this.voxels(arm, { parent: this.tilt, seed: 174 });
    this.glowRing = this.light(new LineField(circleSegs(13.3, 90, { c: '#ff5fd0', k: 1.2, t0: 44.3, dur: 0.4, w: 1 }), { width: 0.3 }), this.tilt);
    const beats = this.tl.beats.filter((b) => b > 44.6 && b < 48.8);
    const cols = ['#ff5fd0', '#ffffff', '#b794ff', '#ffd23f', '#38e8ff', '#2bff88'];
    const R = rng(175);
    this.notes = beats.flatMap((b, i) => [0, 1].map((j) => {
      const m = this.sprite(note(cols[(i * 2 + j) % cols.length]), { scale: 0.3, depth: 1.2, puff: 0.5, outline: '#1b0a2a', seed: 176 + i * 2 + j });
      return { m, t0: b + j * 0.12, a: R() * Math.PI * 2, sp: 9 + R() * 6, up: 10 + R() * 8, rz: (R() - 0.5) * 3 };
    }));
    this.rings = this.tl.beats.filter((b) => b > 46.85 && b < 48.8).map((b, i) => ({ t0: b, f: this.light(new LineField(circleSegs(12.9, 90, { c: i % 2 ? '#b794ff' : '#ff9cf0', k: 1.4, t0: b, dur: 0, w: 1 }), { width: 0.4 }), this.tilt) }));
    this.A = this.stack('L21', [
      { words: ['TÚ', 'ERES'], size: 0.27, style: 'kirara' },
      { words: ['MÚSICA'], size: 0.31, style: 'gold', key: true, anim: 'slam' },
      { words: ['PARA', 'MÍ'], size: 0.27, style: 'white', key: ['MÍ'], keyStyle: 'kiraraKey' },
    ], { pos: [0, 18.5, 0] });
  }
  update(t) {
    this.camPath(t, [
      [44.4, [0, 12, 58], [0, 8, 0], -0.15],
      [44.9, [0, 4.5, 49], [0, 4.5, 0], 0, 'x'],
      [46.6, [2, 5, 46], [0, 4.5, 0], -0.03, 's'],
      [47.6, [0, 4, 36], [0, -2, -6], 0.05, 's'],
      [48.85, [0, 1, 20], [0, -4.5, -6], 0.6, 'i'],
    ], { hand: 0.3, seed: 43 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 46.95, exitStyle: 'explode', force: 40 });
    this.disc.rotation.z = -t * 3.2;
    this.glowRing.mesh.scale.setScalar(1 + 0.05 * this.beat.pulse(t, 7));
    for (const r of this.rings) {
      const dt = t - r.t0;
      r.f.mesh.visible = dt > 0 && dt < 1.2;
      if (dt > 0) { r.f.mesh.scale.setScalar(1 + 1.7 * dt); r.f.u.uFade.value = clamp(1 - dt / 1.2); }
    }
    for (const n of this.notes) {
      const dt = t - n.t0, on = dt >= 0 && dt < 1.5;
      n.m.visible = on;
      if (!on) continue;
      const r = 12 + n.sp * dt;
      const s = 0.3 * popS(t, n.t0, 0.25) * (dt > 1.1 ? 1 - (dt - 1.1) / 0.4 : 1);
      n.m.position.set(Math.cos(n.a) * r, -5 + 2 + n.up * dt - 3 * dt * dt + Math.sin(n.a) * r * 0.45, -6 + Math.sin(n.a) * 4);
      n.m.rotation.z = n.rz * dt;
      n.m.scale.setScalar(Math.max(1e-4, s));
    }
  }
}

// ------------------------------------------------------------------ Z3: DOMAIN CLASH (máxima tensión)
export class Choque extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#020104', mid: '#0a0414', bottom: '#14061e', midPos: 0.5, stars: 0.35, starBright: 1.1, bands: 0.06, bandCount: 14 } });
    this.g = new DomainSphere({ rim: '#2bff88', inner: '#021108', gridCol: '#10b956', grid: 0.4, rimAmt: 3.0 });
    this.p = new DomainSphere({ rim: '#ff5fd0', inner: '#14021c', gridCol: '#a855f7', grid: 0.4, rimAmt: 3.0 });
    for (const s of [this.g, this.p]) { this.add(s.mesh); this.anim.push(s.mesh); }
    this.mcG = this.light(magicCircle({ r: 8, t0: 48.6, dur: 0.6, color: '#2bff88', color2: '#ffc21f', n: 7, m: 3 }));
    this.mcP = this.light(magicCircle({ r: 8, t0: 48.7, dur: 0.6, color: '#ff5fd0', color2: '#b794ff', n: 5, m: 2 }));
    this.bolts = new Lightning(this, { bolts: 5, n: 10, color: '#f5f3ff', width: 0.34, seed: 181 });
    this.sparks = [48.85, 49.72, 50.40].map((t0, i) => { const b = new Burst(110, ['#ffffff', '#2bff88', '#ff5fd0', '#ffd23f'], { t0, speed: 46, drag: 2.4, gravity: 6, life: 0.9, size: 0.4, origin: new THREE.Vector3(0, -6, -2), flat: 0.7, seed: 182 + i, glow: 1.1 }); this.add(b.mesh); return b; });
    this.shock = this.light(new GlowField([{ p: [0, -6, -1], c: '#ffffff', s: 240, spike: 1, k: 1.5, t0: 48.85 }], { scale: 40, pop: 2, twinkle: 0.6 }));
    this.A = this.stack('L23', [
      { words: ['VIVIR'], size: 0.36, style: 'white' },
      { words: ['LA', 'VIDA', 'EN'], size: 0.187, style: 'white' },
      { words: ['MÁXIMA'], size: 0.31, style: 'jackpot' },
      { words: ['TENSIÓN'], size: 0.27, style: 'jackpot', key: true, anim: 'slam' },
    ], { pos: [0, 20.5, 4] });
  }
  update(t) {
    this.camPath(t, [
      [48.7, [0, 0, 70], [0, 2, 0], 0.2],
      [49.1, [0, 4, 54], [0, 4, 0], 0, 'x'],
      [50.3, [1.5, 4, 51], [0, 4, 0], -0.03, 's'],
      [50.95, [0, 3, 44], [0, 2, 0], 0.05, 's'],
    ], { hand: 0.45, seed: 45 });
    super.update(t);
    this.A.update(t, this.beat, { jitter: t > 50.4 ? 0.3 * Math.exp(-(t - 50.4) * 3) : 0 });
    const enter = easeOutCubic(smooth(48.6, 49.05, t));
    const bp = this.beat.pulse(t, 6), push = 1.3 * Math.sin(t * 9) * 0.3 + bp * 1.2;
    const ten = smooth(50.35, 50.5, t);
    const R = 10.5 * enter * (1 + 0.04 * bp + 0.08 * ten);
    const gx = -lerp(30, 10.2, enter) + push, px = lerp(30, 10.2, enter) - push;
    this.g.mesh.position.set(gx, -6, -10); this.p.mesh.position.set(px, -6, -10);
    this.g.mesh.scale.setScalar(Math.max(1e-3, R)); this.p.mesh.scale.setScalar(Math.max(1e-3, R));
    this.g.mesh.rotation.y = t * 0.6; this.p.mesh.rotation.y = -t * 0.6;
    for (const s of [this.g, this.p]) s.u.uRimAmt.value = 3.0 + 2.5 * ten + 1.2 * bp;
    this.mcG.group.position.set(gx, -6, 1); this.mcP.group.position.set(px, -6, 1);
    this.mcG.group.rotation.z = t * 1.2; this.mcP.group.rotation.z = -t * 1.2;
    const on = smooth(48.8, 49.0, t);
    const pairs = [
      [new THREE.Vector3(-0.5, -15, -2), new THREE.Vector3(0.5, 4, -2)],
      [new THREE.Vector3(-2, -12, -1), new THREE.Vector3(2, 1, -1)],
      [new THREE.Vector3(1.5, -17, -3), new THREE.Vector3(-1.5, 6, -3)],
      [new THREE.Vector3(gx + 6, -6, 0), new THREE.Vector3(px - 6, -6, 0)],
      [new THREE.Vector3(0, -6, -1), new THREE.Vector3(0, 9, -4)],
    ];
    this.bolts.update(t, pairs, 1.8 + 1.5 * ten, on);
    for (const b of this.sparks) b.update(t);
  }
}

// ------------------------------------------------------------------ Z4: "CONSTELACIÓN" drawn across the sky
export class Constelaciones extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 3, top: '#010008', mid: '#0a0530', bottom: '#1f0838', midPos: 0.5, stars: 0.75, starBright: 1.5, bands: 0.03, neb: 0.85, nebA: '#3730a3', nebB: '#db2777' } });
    starSky(this, { n: 450, r: 190, seed: 191 });
    const figs = [['★', [-34, 30, -70], 1.6, '#ffd23f'], ['♥', [30, 34, -80], 1.7, '#ff5fd0'], ['7', [-30, -26, -75], 1.5, '#2bff88'], ['A', [34, -30, -85], 1.6, '#38e8ff'], ['K', [0, 46, -95], 1.5, '#b794ff'], ['♥', [-6, -40, -90], 1.4, '#ff9cf0']];
    figs.forEach(([gch, pos, sc, c], i) => this.light(new Constellation({ text: gch, t0: 50.95 + i * 0.18, dur: 0.35, scale: sc, color: c, starColor: '#ffffff', lineW: 0.16, starSize: 44, lineK: 1.0, starK: 1.4, pos })));
    this.duo = this.light(new GlowField([{ p: [-2.6, 22, -3], c: '#2bff88', s: 110, spike: 1, k: 1.6, t0: 50.9 }, { p: [2.6, 22, -3], c: '#ff5fd0', s: 110, spike: 1, k: 1.6, t0: 50.9 }], { scale: 40, pop: 2 }));
    this.light(new LineField([{ a: [-2.6, 22, -3], b: [2.6, 22, -3], c: '#fff0fb', w: 1, k: 1.4, t0: 50.95, d: 0.2 }], { width: 0.3 }));
    this.A = this.stack('L24', [
      { words: ['UNIDOS'], size: 0.33, style: 'kiraraKey', key: true, anim: 'slam' },
      { words: ['COMO', 'UNA'], size: 0.23, style: 'white' },
    ], { pos: [0, 17, 0] });
    const cs = { scale: 0.6, starColor: '#ffffff', lineW: 0.34, starSize: 34, lineK: 1.6, starK: 1.7, pop: 3 };
    const parts = ['CONS', 'TELA', 'CIÓN'], pc = ['#ff7ae0', '#b794ff', '#38e8ff'];
    this.word = parts.map((txt, i) => this.light(new Constellation({ text: txt, t0: 52.2 + i * 0.17, dur: 0.22, color: pc[i], pos: [0, 8.5 - i * 5.6, 0], ...cs })));
    // the same stars wait in the sky before the lines join them
    const R = rng(192), pre = [];
    parts.forEach((txt, i) => starText(txt).nodes.forEach((n) => pre.push({ p: [n.x * 0.6, 8.5 - i * 5.6 + n.y * 0.6, -0.4], c: '#e0e7ff', s: 20 + R() * 10, spike: 0.6, k: 0.8, t0: 51.0 + R() * 0.9, t1: 52.6 })));
    this.pre = this.light(new GlowField(pre, { scale: 40, pop: 2, twinkle: 0.5 }));
  }
  update(t) {
    this.camPath(t, [
      [50.85, [0, 22, 62], [0, 14, 0], -0.1],
      [51.3, [0, 6, 50], [0, 5.5, 0], 0, 'x'],
      [52.1, [1.5, 5, 47], [0, 4.5, 0], 0.03, 's'],
      [52.85, [-1, 5, 45], [0, 4.5, 0], -0.02, 's'],
      [53.1, [0, 5, 78], [0, 5, 0], 0, 'x'],
    ], { hand: 0.25, seed: 47 });
    super.update(t);
    this.A.update(t, this.beat);
    const bp = this.beat.pulse(t, 7);
    for (const c of this.word) c.group.scale.setScalar(1 + 0.03 * bp);
  }
}

// ------------------------------------------------------------------ Z5: slot machine of hearts (gran CONEXIÓN)
export class Union extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 3, top: '#04010c', mid: '#18082e', bottom: '#3a0a36', midPos: 0.5, stars: 0.6, starBright: 1.3, bands: 0.03, neb: 0.7, nebA: '#0e7a3c', nebB: '#be185d' } });
    this.sky = this.light(celestialSphere({ r: 85, t0: 52.9, dur: 1.0, color: '#a78bfa', color2: '#2bff88', stars: 450, seed: 201 }));
    const HP = heartColored('#ff5fd0', '#a3123a');
    const syms = [HP, seven('#ff2e4c'), star5('#b794ff'), CHERRY, heartColored('#ff2e4c', '#7a1040'), BELL, GEM, star5('#ff5fd0')];
    this.stops = [54.2, 54.45, 54.69];
    this.slot = new SlotMachine({ symbols: syms, title: 'JACKPOT', bulbs: ['#2bff88', '#ff5fd0', '#ffd23f'], frame: '#ffd23f', top: '#7c1d6f', spins: this.stops.map((t1, r) => ({ t0: 53.05, t1, target: 0, speed: 25 + r * 2 })), pull: 53.1 });
    this.slot.group.scale.setScalar(0.66); this.slot.group.position.set(0, -2.5, -4);
    this.add(this.slot.group);
    this.heart = this.light(new Constellation({ geo: heartGeo(24, 0.8), t0: 54.62, dur: 0.35, color: '#ff5fd0', starColor: '#ffffff', lineW: 0.5, starSize: 60, lineK: 2.0, starK: 2.0, pop: 3, pos: [0, -2, -12] }));
    this.duo = this.light(new GlowField([{ p: [0, 0, 0], c: '#2bff88', s: 140, spike: 1, k: 1.6, t0: 53.0 }, { p: [0, 0, 0], c: '#ff5fd0', s: 140, spike: 1, k: 1.6, t0: 53.0 }, { p: [0, 6, 2], c: '#ffffff', s: 280, spike: 1, k: 1.2, t0: 54.69 }], { scale: 40, pop: 3, twinkle: 0.1 }));
    this.hearts = new Burst(240, ['#ff5fd0', '#ff2e6e', '#ffffff', '#ffd23f', '#2bff88'], { t0: 54.69, speed: 52, drag: 1.9, gravity: 16, life: 1.7, size: 0.6, origin: new THREE.Vector3(0, -2, 2), flat: 0.6, seed: 202, glow: 0.45 });
    this.add(this.hearts.mesh);
    chipRain(this, { n: 14, t0: 54.69, z: -2, d: 20, w: 40, h: 60, speed: 20, seed: 203 });
    this.A = this.stack('L25', [
      { words: ['PORQUE', 'NO', 'HAY'], size: 0.145, style: 'white' },
      { words: ['AMOR'], size: 0.45, style: 'kiraraKey', key: true, anim: 'slam' },
    ], { pos: [0, 18.5, 0] });
    this.B = this.stack('L25', [
      { words: ['SIN', 'UNA', 'GRAN'], size: 0.156, style: 'white' },
      { words: ['CONEXIÓN'], size: 0.26, style: 'gold', key: true, anim: 'slam' },
    ], { pos: [0, 18, 0] });
  }
  update(t) {
    this.camPath(t, [
      [53.0, [0, 6, 64], [0, 4, 0], 0.15],
      [53.5, [0, 3.5, 50], [0, 3, 0], 0, 'x'],
      [54.6, [-1.5, 3.5, 47], [0, 3, 0], 0.03, 's'],
      [54.8, [0, 3.5, 53], [0, 3, 0], -0.02, 'x'],
      [55.3, [0, 3.5, 46], [0, 3, 0], 0.3, 's'],
    ], { hand: 0.3, seed: 49 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 53.85, exitStyle: 'explode', force: 35 });
    this.B.update(t, this.beat);
    const jp = t - 54.69;
    this.slot.update(t, (jp > 0 ? 2.5 * Math.exp(-jp * 2) : 0) + this.beat.pulse(t, 8));
    this.sky.group.rotation.set(0.25, t * 0.1, 0);
    // two stars orbit the machine and collide on CONEXIÓN
    const k = smooth(53.0, 54.69, t), r = lerp(17, 0.5, easeInCubic(k)), a = t * 4.2;
    const on = jp < 0 ? 1 : 0;
    this.duo.setPos(0, Math.cos(a) * r, 6 + Math.sin(a) * r * 0.45, 2 + Math.sin(a) * 3);
    this.duo.setPos(1, -Math.cos(a) * r, 6 - Math.sin(a) * r * 0.45, 2 - Math.sin(a) * 3);
    if (!on) { this.duo.setPos(0, 0, -999, 0); this.duo.setPos(1, 0, -999, 0); }
    this.duo.done('pos');
    this.heart.group.scale.setScalar(1 + 0.08 * this.beat.pulse(t, 7));
    this.hearts.update(t);
  }
}

// ------------------------------------------------------------------ Z6: final title (apuesto por ti)
export class Final extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 3, top: '#010006', mid: '#0c0626', bottom: '#240a34', midPos: 0.5, stars: 0.7, starBright: 1.4, bands: 0.03, neb: 0.8, nebA: '#065f46', nebB: '#9d174d' } });
    starSky(this, { n: 420, r: 170, seed: 211 });
    this.mcG = this.light(magicCircle({ r: 10, t0: 55.2, dur: 0.9, color: '#2bff88', color2: '#ffc21f', n: 7, m: 3, ticks: 48 }));
    this.mcP = this.light(magicCircle({ r: 10, t0: 55.35, dur: 0.9, color: '#ff5fd0', color2: '#b794ff', n: 5, m: 2, ticks: 48 }));
    this.mcG.group.position.set(-5, 4, -10); this.mcP.group.position.set(5, 4, -10);
    this.t1 = this.text('APUESTO', { top: '#fffbe6', bottom: '#ffc21f', outline: '#2a1400', depth: 3, shine: 0.6, glow: 0.18, seed: 212 });
    this.t2 = this.text('POR TI', { top: '#fff0fb', bottom: '#ff5fd0', outline: '#2a0526', depth: 3, shine: 0.6, glow: 0.18, seed: 213 });
    this.t1.position.set(0, 9, 0); this.t2.position.set(0, 3, 0);
    this.led = new Led7('8:88', { on: '#2bff88', off: '#06200f', bright: 2.2 });
    this.led.mesh.scale.setScalar(0.42); this.led.mesh.position.set(0, -4.2, 0); this.add(this.led.mesh);
    this.duo = this.light(new GlowField([{ p: [0, 0, 0], c: '#2bff88', s: 120, spike: 1, k: 1.6, t0: 55.2 }, { p: [0, 0, 0], c: '#ff5fd0', s: 120, spike: 1, k: 1.6, t0: 55.2 }], { scale: 40, pop: 2, twinkle: 0.1 }));
    chipRain(this, { n: 10, z: -14, d: 30, w: 50, h: 70, speed: 6, seed: 214 });
    this.burst = new Burst(200, ['#2bff88', '#ff5fd0', '#ffd23f', '#ffffff'], { t0: 55.25, speed: 50, drag: 2.0, gravity: 5, life: 1.6, size: 0.45, origin: new THREE.Vector3(0, 6, -4), flat: 0.8, seed: 215, glow: 0.9 });
    this.add(this.burst.mesh);
  }
  update(t) {
    this.camPath(t, [
      [55.1, [0, 6, 30], [0, 5, 0], -0.25],
      [55.7, [0, 4.5, 44], [0, 4, 0], 0, 'o'],
      [58.3, [0, 4, 37], [0, 4, 0], 0.03, 's'],
    ], { hand: 0.25, seed: 51 });
    super.update(t);
    const bp = this.beat.pulse(t, 7);
    const fit1 = Math.min(0.42, 17 / 57), fit2 = Math.min(0.5, 17 / 49);
    this.t1.scale.setScalar(fit1 * popS(t, 55.3, 0.35) * (1 + 0.03 * bp));
    this.t2.scale.setScalar(fit2 * popS(t, 55.62, 0.35) * (1 + 0.03 * bp));
    this.mcG.group.rotation.z = t * 0.4; this.mcP.group.rotation.z = -t * 0.4;
    this.led.update(t > 56.0 ? (Math.floor(t * 2) % 2 ? '4:11' : '4:11') : '    ');
    this.led.mesh.visible = t > 56.0 && (t < 56.6 ? Math.floor(t * 8) % 2 === 0 : true);
    const a = t * 2.0, r = 6;
    this.duo.setPos(0, Math.cos(a) * r, 15.5 + Math.sin(a) * r * 0.3, Math.sin(a) * 2);
    this.duo.setPos(1, -Math.cos(a) * r, 15.5 - Math.sin(a) * r * 0.3, -Math.sin(a) * 2);
    this.duo.done('pos');
    this.burst.update(t);
  }
}
