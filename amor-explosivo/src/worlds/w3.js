// Worlds 9-12: the instrumental drop (heart warp tunnel, heart planet) and the chorus title.
import * as THREE from 'three';
import { World, setU } from './base.js';
import { FLOWER, SPARKLE, STAR, MUSIC, heartColored, circleSprite } from '../sprites.js';
import { CubeCloud, Burst } from '../particles.js';
import { col, voxelMesh } from '../voxel.js';
import { STYLE } from '../text.js';
import { rng, clamp, smooth, easeOutCubic, easeInCubic, lerp } from '../util.js';
import { HeartFirework } from './w2.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const heartXY = (th) => [16 * Math.sin(th) ** 3, 13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th) + 2.5];

// ------------------------------------------------------------------ W9: heart-shaped warp tunnel after the explosion
export class Warp extends World {
  constructor(ctx) {
    super(ctx, { fov: 70, bg: { top: '#05010d', mid: '#1a0533', bottom: '#05010d', midPos: 0.5, stars: 0.3, starBright: 1.0, bands: 0, vignette: 1.2 } });
    this.NR = 12; this.space = 11; this.L = this.NR * this.space; this.speed = 70;
    const ringCols = ['#ff3d7f', '#c084fc', '#38e8ff', '#ffd23f'];
    const vox = []; this.rc = [];
    for (let j = 0; j < this.NR; j++) {
      const n = 64;
      for (let i = 0; i < n; i++) {
        const [hx, hy] = heartXY((i / n) * Math.PI * 2);
        vox.push({ x: 0, y: 0, z: 0, c: col(ringCols[j % 4]), g: 0.55 });
        this.rc.push([j, hx * 0.95, hy * 0.95, i]);
      }
    }
    this.rings = voxelMesh(vox, { seed: 91 }); this.add(this.rings);
    // light streaks
    const R = rng(92);
    const sv = []; this.sr = [];
    for (let i = 0; i < 260; i++) {
      sv.push({ x: 0, y: 0, z: 0, c: col(['#ffffff', '#ff9cc2', '#7df9ff', '#ffd23f'][i % 4]), g: 1.2 });
      const a = R() * Math.PI * 2, r = 6 + R() * 30;
      this.sr.push([Math.cos(a) * r, Math.sin(a) * r, R(), 0.6 + R() * 0.8]);
    }
    this.streaks = voxelMesh(sv, { seed: 93 }); this.add(this.streaks);
    // hearts zooming past
    this.hearts = Array.from({ length: 10 }, (_, i) => {
      const m = this.sprite(heartColored(['#ff2e6e', '#c084fc', '#ffd23f', '#ff7ab6'][i % 4], '#4c0d2e'), { scale: 0.35, depth: 1.5, puff: 0.6, outline: '#12010a', seed: 94 + i });
      const a = R() * Math.PI * 2, r = 5 + R() * 6;
      return { m, x: Math.cos(a) * r, y: Math.sin(a) * r, off: R(), sp: 0.8 + R() * 0.5 };
    });
    // debris of the bomb flying past the camera
    this.debris = new Burst(280, ['#ffd23f', '#ff8a1f', '#ff2e4c', '#ffffff', '#ff7ab6'], { t0: 22.276, speed: 70, drag: 1.6, gravity: 0, life: 1.3, size: 0.85, origin: new THREE.Vector3(0, 0, -25), flat: 1, spin: 12, seed: 99, glow: 0.45 });
    this.add(this.debris.mesh);
    this.boomTxt = this.text('¡BOOM!', { top: '#ffffff', bottom: '#ffb21f', outline: '#1a0500', outlineWidth: 1, depth: 5, shine: 0.7, glow: 0.15, seed: 100 });
  }
  update(t) {
    const tt = t - 22.276;
    const spin = tt * 0.9 + Math.sin(tt * 2) * 0.2;
    this.look(Math.sin(tt * 1.3) * 1.5, Math.cos(tt * 1.1) * 1.5, 10, Math.sin(tt * 1.3 + 0.6) * 3, Math.cos(tt * 1.1 + 0.6) * 3, -60, spin);
    super.update(t);
    const bp = this.beat.pulse(t, 6);
    for (let i = 0; i < this.rc.length; i++) {
      const [j, x, y, k] = this.rc[i];
      const z = ((j * this.space + tt * this.speed) % this.L) - this.L + 8;
      const near = clamp((z + 2) / 8);
      const wob = 1 + 0.1 * bp + 0.05 * Math.sin(k * 0.6 + t * 8);
      const s = 1.3 * (1 - near) * (1 + 0.45 * bp);
      const a = t * (j % 2 ? 0.5 : -0.5);
      const ca = Math.cos(a), sa = Math.sin(a);
      _p.set((x * ca - y * sa) * wob, (x * sa + y * ca) * wob, z); _e.set(0, 0, a); _q.setFromEuler(_e); _s.set(s, s, s * 1.6);
      _m.compose(_p, _q, _s); this.rings.setMatrixAt(i, _m);
    }
    this.rings.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.sr.length; i++) {
      const [x, y, o, sp] = this.sr[i];
      const z = ((o * 260 + tt * 160 * sp) % 260) - 250;
      _p.set(x, y, z); _q.identity(); _s.set(0.22, 0.22, 6 + 6 * sp);
      _m.compose(_p, _q, _s); this.streaks.setMatrixAt(i, _m);
    }
    this.streaks.instanceMatrix.needsUpdate = true;
    for (const h of this.hearts) {
      const z = ((h.off * 140 + tt * 55 * h.sp) % 140) - 130;
      h.m.position.set(h.x, h.y, z); h.m.rotation.set(0, Math.sin(t * 3 + h.off * 9) * 0.6, t * 2 + h.off * 6);
      h.m.visible = tt > 0.25;
    }
    this.debris.update(t);
    // ¡BOOM! flies at the camera and bursts
    const b = this.boomTxt; const k = clamp(tt / 0.5);
    b.visible = tt >= 0 && tt < 1.0;
    // looks straight down the tunnel axis so it stays centred while the camera spins
    b.position.set(0, 0, 10 - (40 - 22 * easeOutCubic(k) - 12 * clamp((tt - 0.5) / 0.4)));
    b.scale.setScalar(0.24 * (1 + 0.1 * Math.exp(-tt * 6) * Math.sin(tt * 40)));
    b.rotation.z = -spin * 0.9; // cancels the camera roll: stays readable
    setU(b, 'uExplode', clamp((tt - 0.58) / 0.38) * 1.25); setU(b, 'uExplodeForce', 30); setU(b, 'uForward', 3);
  }
}

// ------------------------------------------------------------------ W10: the heart planet
export class Cosmos extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#02010c', mid: '#110732', bottom: '#2c0f55', midPos: 0.45, stars: 0.8, starBright: 1.6, bands: 0.05, vignette: 0.7 } });
    this.planet = this.sprite(heartColored('#ff3d7f', '#9d174d', '#ffd6e4'), { pos: [0, 0, 0], scale: 1.45, depth: 3, puff: 1.2, puffMax: 7, outline: '#2a0418', seed: 101 });
    this.ringG = new THREE.Group(); this.add(this.ringG);
    const rv = [];
    const R = rng(102);
    for (let i = 0; i < 220; i++) { const a = R() * Math.PI * 2, r = 19 + R() * 6; rv.push({ x: Math.cos(a) * r, y: (R() - 0.5) * 0.8, z: Math.sin(a) * r, sx: 0.5 + R() * 0.7, sy: 0.5 + R() * 0.5, sz: 0.5 + R() * 0.7, c: col(['#ffd6f0', '#c084fc', '#ffd23f', '#ffffff'][i % 4]), g: 0.5 + R() * 0.8 }); }
    this.ring = this.voxels(rv, { parent: this.ringG, seed: 103 });
    this.ringG.rotation.set(0.42, 0, -0.32);
    this.moons = [[circleSprite(4, { c: '#38e8ff', g: 0.3 }, { hi: { c: '#d9fbff', g: 0.4 }, shade: '#0e7490' }), 28, 0.7, 0.8], [circleSprite(3, { c: '#ffd23f', g: 0.3 }, { hi: { c: '#fff8d0', g: 0.5 }, shade: '#b45309' }), 34, -0.5, 2.6], [circleSprite(2, { c: '#a78bfa', g: 0.3 }, { shade: '#5b21b6' }), 22, 1.1, 4.1]]
      .map(([sp, r, w, ph], i) => ({ m: this.sprite(sp, { scale: 0.9, depth: 1, puff: 0.9, seed: 104 + i }), r, w, ph }));
    this.comets = new CubeCloud(90, ['#ffffff', '#ffd6f0', '#7df9ff'], { seed: 108, glow: 1.6 });
    this.add(this.comets.mesh);
    this.cR = [[-60, 40, -60, 1.0, 25.2], [70, 55, -90, -1.0, 26.0], [-50, -30, -70, 1.0, 26.9]];
    // song credit while the music breathes
    // (rides with the camera, 10 units in front, so the orbiting moons never cover it)
    this.scene.add(this.camera);
    const a = this.text('MEGAR FT. NYAKO', { top: '#ffffff', bottom: '#ffb3d9', outline: '#1a0526', depth: 1.5, shine: 0.4, glow: 0.05, seed: 109, parent: this.camera });
    a.position.set(0, -1.95, -10);
    this.prop(a, { t0: 25.4, anim: 'assemble', dur: 0.5, s: 0.032, bob: 0.015, wob: 0.0, beat: 0.03, t1: 27.0, exit: 'shrink' });
    const note = this.sprite(MUSIC, { depth: 1.2, puff: 0.4, outline: '#1a0526', seed: 110, parent: this.camera });
    note.position.set(0, -1.45, -10);
    this.prop(note, { t0: 25.3, anim: 'pop', s: 0.065, bob: 0.04, wob: 0.2, beat: 0.2, t1: 27.0 });
  }
  portal(t) { return this.project(new THREE.Vector3(0, 1.5, 0).applyMatrix4(this.planet.matrixWorld), 15); }
  update(t) {
    const tt = t - 24.981;
    const ang = -0.7 + tt * 0.32;
    const dist = 78 - 12 * tt;
    const k = clamp((t - 27.0) / 0.675);
    const d = lerp(dist, 6, easeInCubic(k));
    this.look(Math.sin(ang) * d, 6 - 6 * k, Math.cos(ang) * d, 0, 1.5 * k, 0, 0.12 - 0.2 * tt / 2.7);
    super.update(t);
    const bp = this.beat.pulse(t, 6);
    this.planet.rotation.y = Math.sin(t * 0.9) * 0.45;
    this.planet.scale.setScalar(1.45 * (1 + 0.06 * bp));
    this.planet.updateMatrixWorld();
    this.ring.rotation.y = t * 0.5;
    this.moons.forEach((o) => { const a = t * o.w + o.ph; o.m.position.set(Math.cos(a) * o.r, Math.sin(a * 0.7) * 6, Math.sin(a) * o.r); o.m.lookAt(this.camera.position); });
    let n = 0;
    for (const [x0, y0, z0, dir, t0] of this.cR) {
      const dt = t - t0;
      for (let i = 0; i < 30; i++) {
        const v = dt - i * 0.012;
        const on = v > 0 && v < 1.2;
        this.comets.set(n++, x0 + dir * v * 90, y0 - v * 45, z0, on ? 0.9 * (1 - i / 30) : 0);
      }
    }
    this.comets.done();
  }
}

// ------------------------------------------------------------------ W11: "me siento viva" (heartbeat + ECG + flowers)
export class Viva extends World {
  constructor(ctx) {
    super(ctx, { bg: { top: '#0d0420', mid: '#3a0f5a', bottom: '#ff3d7f', midPos: 0.38, stars: 0.4, starBright: 1.1, bands: 0.07 } });
    this.heart = this.sprite(heartColored('#ff2e4c', '#9f1239', '#ffd0d8'), { pos: [0, 10.5, -6], scale: 0.8, depth: 2.5, puff: 1.0, puffMax: 6, outline: '#2a0008', seed: 111 });
    this.N = 150;
    this.ecg = new CubeCloud(this.N, ['#3ddc84'], { seed: 112, glow: 1.3 });
    this.add(this.ecg.mesh);
    const R = rng(113);
    const fpos = [[-11, -22], [11, -21], [-7, -27], [8, -28], [0, -30], [-13, -4], [13, -3], [-12.5, 14], [12.5, 15], [-3, -25], [4, -24]];
    this.flowers = fpos.map(([x, y], i) => {
      const pal = i % 3 === 0 ? { P: { c: '#c084fc', g: 0.35 }, Y: { c: '#ffd23f', g: 0.7 }, G: '#3ddc84' } : i % 3 === 1 ? { P: { c: '#ffd23f', g: 0.35 }, Y: { c: '#ff7ab6', g: 0.7 }, G: '#3ddc84' } : FLOWER.pal;
      const s = 0.34 + R() * 0.22;
      const m = this.sprite({ rows: FLOWER.rows, pal }, { pos: [x, y, -3 - R() * 5], depth: 1.2, puff: 0.6, outline: '#14051f', rot: [0, 0, (R() - 0.5) * 0.6], seed: 114 + i });
      this.prop(m, { t0: 29.7 + i * 0.035, anim: 'spin', dur: 0.4, s, beat: 0.12, wob: 0.12 });
      return m;
    });
    this.petals = new Burst(200, ['#ff7ab6', '#ffd23f', '#c084fc', '#ffffff', '#3ddc84'], { t0: 29.73, speed: 38, drag: 2.0, gravity: 9, life: 1.6, size: 0.5, origin: new THREE.Vector3(0, -12, -8), flat: 0.4, spin: 10, seed: 130, glow: 0.35 });
    this.add(this.petals.mesh);
    this.A = this.stack('L8', [
      { words: ['DESDE', 'QUE'], size: 0.22 },
      { words: ['TE', 'CONOCÍ'], size: 0.22, key: ['CONOCÍ'], keyStyle: 'rezeKey' },
    ], { pos: [0, 4.5, 2] });
    this.B = this.stack('L8b', [
      { words: ['ME', 'SIENTO'], size: 0.24 },
      { words: ['VIVA'], size: 0.5, key: true, style: 'green', anim: 'slam', depth: 4.5 },
    ], { pos: [0, -11.5, 2] });
  }
  update(t) {
    this.camPath(t, [
      [27.6, [0, 9, 9], [0, 9.5, -10], 0.2],
      [28.1, ...this.frame(this.A, 37), 0.0, 'x'],
      [28.95, ...this.frame(this.A, 35, { x: 1.5 }), -0.03, 's'],
      [29.2, ...this.frame(this.B, 34, { up: 0 }), 0.02, 'q'],
      [29.8, ...this.frame(this.B, 31, { up: 0 }), 0.0, 'x'],
      [30.45, ...this.frame(this.B, 29.5, { up: 0, x: -1.5 }), -0.05, 's'],
    ], { hand: 0.25, seed: 11 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 29.3, exitStyle: 'shrink' });
    this.B.update(t, this.beat);
    // heartbeat: double-thump on every beat
    const { dt } = this.beat.last(t);
    const thump = Math.exp(-dt * 12) + (dt > 0.16 ? 0.6 * Math.exp(-(dt - 0.16) * 12) : 0);
    this.heart.scale.setScalar(0.8 * (1 + 0.13 * thump));
    this.heart.material.uniforms.uGlowAdd.value = 0.25 * thump;
    // ECG: a pen sweeps left->right, the trace shows spikes on the beats
    const W = 30, speed = 12, penX = ((t * speed) % (W * 1.25)) - W / 2;
    const sig = (tau) => {
      const { dt: d } = this.beat.last(tau);
      if (d < 0.03) return d / 0.03;
      if (d < 0.06) return 1.0 - (d - 0.03) / 0.03 * 4.5;
      if (d < 0.1) return -3.5 + (d - 0.06) / 0.04 * 3.5;
      if (d < 0.25 && d > 0.17) return Math.sin((d - 0.17) / 0.08 * Math.PI) * 0.8;
      return 0;
    };
    for (let i = 0; i < this.N; i++) {
      const x = -W / 2 + (i / (this.N - 1)) * W;
      const age = (penX - x) / speed;
      const vis = age >= 0 && age < 2.2;
      const y = vis ? sig(t - age) * 1.0 : 0;
      const s = vis ? 0.5 * (1 - age / 2.4) + (age < 0.05 ? 0.35 : 0) : 0;
      this.ecg.set(i, x, -6.6 + y, 4, s);
    }
    this.ecg.done();
    this.petals.update(t);
    const v = smooth(29.7, 30.1, t);
    this.bg.u.uC2.value.set('#ff3d7f').lerp(new THREE.Color('#ffb347'), v);
    this.bg.u.uBright.value = 1 + 0.15 * v;
  }
}

// ------------------------------------------------------------------ W12: the title drop "¡AMOR EXPLO-SIVO!"
export class Titulo extends World {
  constructor(ctx) {
    super(ctx, { bg: { mode: 1, rays: 20, rayA: '#2b0d52', rayB: '#3d1470', stars: 0.4, starBright: 1.2, vignette: 0.7 } });
    const mk = (s, sty, seed) => this.text(s, { top: sty.top, bottom: sty.bottom, outline: sty.outline, outlineWidth: 1, depth: 5, shine: 0.6, glow: 0.1, seed });
    this.words = [
      { m: mk('¡AMOR', STYLE.reze, 141), t0: 30.535, y: 9, z: 0, from: 'slam' },
      { m: mk('EXPLO', STYLE.warm, 142), t0: 31.735, y: 4.2, z: 1, from: 'left' },
      { m: mk('SIVO!', STYLE.warm, 143), t0: 31.84, y: -0.6, z: 2, from: 'right' },
    ];
    const fws = [[30.535, -12, 22, '#ff7ab6'], [30.95, 14, 26, '#38e8ff'], [31.735, 0, 30, '#ffd23f'], [31.9, -16, 10, '#ff2e4c'], [32.05, 16, 12, '#c084fc'], [32.4, -4, 34, '#3ddc84'], [32.62, 8, 20, '#ffffff']];
    this.fw = fws.map(([t0, x, y, c], i) => { const b = new Burst(110, [c, '#ffffff', c], { t0, speed: 26, drag: 2.4, gravity: 5, life: 1.5, size: 0.6, origin: new THREE.Vector3(x, y, -60), flat: 1, spin: 6, seed: 145 + i, glow: 1.5 }); this.add(b.mesh); return b; });
    this.hfw = new HeartFirework(220, ['#ff2e6e', '#ff9cc2', '#ffffff'], { t0: 30.55, origin: new THREE.Vector3(0, 9, -40), radius: 26, size: 0.7, seed: 150, glow: 1.5, life: 2.0 });
    this.add(this.hfw.mesh);
    this.blast = new Burst(500, ['#ffd23f', '#ff8a1f', '#ff2e4c', '#ffffff', '#ff7ab6', '#c084fc'], { t0: 32.62, speed: 70, drag: 1.8, gravity: 8, life: 1.3, size: 0.8, origin: new THREE.Vector3(0, 4, 2), flat: 1, spin: 12, seed: 151, glow: 0.9 });
    this.add(this.blast.mesh);
    [[-9.5, 13, 2], [9.5, 12, 2], [-9, -4, 3], [9.5, -4, 3]].forEach(([x, y, z], i) => {
      const m = this.sprite(i % 2 ? STAR : SPARKLE, { pos: [x, y, z], depth: 1, puff: 0.5, outline: i % 2 ? '#7a3d00' : null, seed: 155 + i });
      this.prop(m, { t0: 31.75 + i * 0.05, anim: 'pop', s: 0.38, spin: 1.5 * (i % 2 ? 1 : -1), beat: 0.3, t1: 32.6, exit: 'shrink' });
    });
  }
  update(t) {
    const tt = t - 30.4;
    const orbit = Math.sin(tt * 1.2) * 0.3;
    const both = smooth(31.68, 31.86, t);
    const d = lerp(lerp(34, 35.5, smooth(30.4, 31.6, t)), lerp(36, 38, smooth(31.86, 32.6, t)), both);
    const ty = lerp(7, 1.8, both);
    const push = t > 32.62 ? easeInCubic(clamp((t - 32.62) / 0.45)) * 25 : 0;
    this.look(Math.sin(orbit) * d, ty + 1 + Math.sin(tt * 0.9) * 1.2, Math.cos(orbit) * d - push, 0, ty, 0, Math.sin(tt * 1.5) * 0.06);
    super.update(t);
    this.bg.u.uRayRot.value = -t * 0.5;
    this.bg.u.uCenter.value.set(0.5, 0.55);
    const bp = this.beat.pulse(t, 9);
    for (const w of this.words) {
      const dt = t - w.t0 + 0.05;
      const m = w.m;
      m.visible = dt >= 0;
      if (!m.visible) continue;
      const k = clamp(dt / 0.17);
      let s = 0.36, x = 0, z = w.z, rz = 0;
      if (w.from === 'slam') { s *= 1 + 1.5 * Math.pow(1 - k, 3); z += 8 * Math.pow(1 - k, 2); }
      else { const e = easeOutCubic(k); x = (w.from === 'left' ? -1 : 1) * 32 * (1 - e); rz = (w.from === 'left' ? 1 : -1) * 0.5 * (1 - e); }
      if (k >= 1) s *= 1 + 0.1 * Math.exp(-(dt - 0.17) * 10) * Math.cos((dt - 0.17) * 40);
      s *= 1 + 0.05 * bp;
      m.scale.setScalar(s);
      m.position.set(x, w.y + Math.sin(t * 2.4 + w.y) * 0.15, z);
      m.rotation.z = rz;
      const u = m.material.uniforms;
      u.uWave.value = 0.22; u.uWaveFreq.value = 0.6;
      u.uExplode.value = t > 32.6 ? clamp((t - 32.6) / 0.7) * 1.25 : 0; u.uExplodeForce.value = 70; u.uForward.value = 2.0; u.uCenter.value.set(0, 0, 0);
    }
    for (const b of this.fw) b.update(t);
    this.hfw.update(t);
    this.blast.update(t);
  }
}
