// The edit: which world is on screen when, how we travel between worlds, and global camera FX.
import * as THREE from 'three';
import { Beat, clamp, easeInCubic, easeInOutCubic, easeOutCubic, fbm1, smooth } from './util.js';
import * as A from './worlds/w1.js';
import * as B from './worlds/w2.js';
import * as Cw from './worlds/w3.js';
import * as D from './worlds/w4.js';

export class Director {
  constructor(ctx) {
    this.ctx = ctx;
    ctx.beat = this.beat = new Beat(ctx.tl);
    const mk = (Cls) => new Cls(ctx);
    // [world, start, end, transition into NEXT world]
    this.seq = [
      { w: mk(A.Luna), t0: 0.0, t1: 2.80, out: { type: 'portal', pre: 0.55, shape: 0, rim: '#fff3b0' } },
      { w: mk(A.Felicidad), t0: 2.80, t1: 5.55, out: { type: 'whip', pre: 0.16, post: 0.16, dir: [1, 0] } },
      { w: mk(A.Ciudad), t0: 5.55, t1: 8.45, out: { type: 'glitch', pre: 0.14, post: 0.14 } },
      { w: mk(A.Infidelidad), t0: 8.45, t1: 11.45, out: { type: 'zoomblur', pre: 0.25, post: 0.3 } },
      { w: mk(B.Pasear), t0: 11.45, t1: 14.95, out: { type: 'portal', pre: 0.45, shape: 1, rim: '#ffd23f' } },
      { w: mk(B.Tonto), t0: 14.95, t1: 16.75, out: { type: 'pixel', pre: 0.18, post: 0.18 } },
      { w: mk(B.Ensenar), t0: 16.75, t1: 19.594, out: { type: 'iris', pre: 0.3, post: 0.22, shape: 1 } },
      { w: mk(B.Bomba), t0: 19.594, t1: 22.276, out: { type: 'cut' } },
      { w: mk(Cw.Warp), t0: 22.276, t1: 24.981, out: { type: 'zoomblur', pre: 0.2, post: 0.25 } },
      { w: mk(Cw.Cosmos), t0: 24.981, t1: 27.675, out: { type: 'portal', pre: 0.6, shape: 1, rim: '#ff7ab6' } },
      { w: mk(Cw.Viva), t0: 27.675, t1: 30.40, out: { type: 'cut' } },
      { w: mk(Cw.Titulo), t0: 30.40, t1: 33.062, out: { type: 'zoomblur', pre: 0.22, post: 0.22 } },
      { w: mk(D.Planes), t0: 33.062, t1: 34.72, out: { type: 'whip', pre: 0.15, post: 0.15, dir: [0, -1] } },
      { w: mk(D.Frio), t0: 34.72, t1: 38.20, out: { type: 'glitch', pre: 0.13, post: 0.13 } },
      { w: mk(D.Semaforo), t0: 38.20, t1: 40.80, out: { type: 'pixel', pre: 0.16, post: 0.16 } },
      { w: mk(D.Enemigos), t0: 40.80, t1: 43.871, out: { type: 'cut' } },
      { w: mk(D.Final), t0: 43.871, t1: 45.5, out: null },
    ];
    // global punctual effects: [time, kind, amount, decay, color]
    this.events = [
      [1.155, 'zoom', 0.04, 8], [2.195, 'zoom', 0.04, 8],
      [4.925, 'flash', 0.22, 10, '#fff1a8'], [4.925, 'zoom', 0.05, 7],
      [7.205, 'zoom', 0.04, 8],
      [10.075, 'rgb', 9, 6], [10.075, 'shake', 0.006, 6],
      [10.955, 'flash', 0.45, 7, '#ff2e4c'], [10.955, 'shake', 0.02, 5], [10.955, 'rgb', 16, 5], [10.955, 'zoom', 0.12, 6],
      [11.45, 'flash', 0.55, 8, '#ffffff'],
      [13.355, 'zoom', 0.05, 7],
      [16.055, 'zoom', 0.07, 7], [16.055, 'shake', 0.006, 7],
      [19.215, 'flash', 0.18, 10, '#ffe9a8'],
      [20.267, 'shake', 0.004, 6], [20.94, 'shake', 0.006, 6], [21.613, 'shake', 0.009, 6], [20.267, 'rgb', 6, 6], [20.94, 'rgb', 8, 6], [21.613, 'rgb', 10, 6],
      [22.276, 'flash', 0.9, 7, '#ffffff'], [22.276, 'shake', 0.03, 3.5], [22.276, 'rgb', 22, 3], [22.276, 'zoom', 0.2, 4],
      [24.981, 'flash', 0.7, 6, '#ffd6f0'],
      [27.675, 'flash', 0.35, 7, '#ffffff'],
      [29.755, 'zoom', 0.06, 6], [29.755, 'flash', 0.2, 8, '#ffd6e4'],
      [30.40, 'flash', 0.5, 6, '#ff9cc2'], [30.535, 'shake', 0.012, 5], [30.535, 'zoom', 0.1, 6],
      [31.735, 'flash', 0.5, 6.5, '#ffffff'], [31.735, 'shake', 0.024, 4], [31.735, 'rgb', 18, 4], [31.735, 'zoom', 0.16, 5],
      [32.62, 'shake', 0.015, 4], [32.62, 'rgb', 12, 5],
      [33.755, 'zoom', 0.05, 7],
      [35.535, 'rgb', 6, 6], [37.675, 'flash', 0.25, 6, '#ffb36b'], [37.675, 'zoom', 0.06, 6],
      [39.165, 'flash', 0.25, 8, '#ff2e4c'], [39.165, 'zoom', 0.06, 7], [40.365, 'flash', 0.22, 8, '#3ddc84'], [40.365, 'zoom', 0.06, 7],
      [42.475, 'zoom', 0.05, 7], [42.955, 'flash', 0.35, 7, '#e8f0ff'], [42.955, 'shake', 0.012, 5], [43.055, 'rgb', 14, 4],
      [43.871, 'flash', 0.9, 4.5, '#ffffff'], [43.871, 'shake', 0.035, 3], [43.871, 'rgb', 20, 3], [43.871, 'zoom', 0.22, 3.5],
    ];
  }

  ev(t, kind) {
    let v = 0;
    for (const [te, k, amt, decay] of this.events) if (k === kind && t >= te) v += amt * Math.exp(-(t - te) * decay);
    return v;
  }
  flash(t) {
    let best = 0, colr = '#ffffff';
    for (const [te, k, amt, decay, c] of this.events) if (k === 'flash' && t >= te) { const v = amt * Math.exp(-(t - te) * decay); if (v > best) { best = v; colr = c; } }
    return [best, colr];
  }

  update(t) {
    const wp = this.ctx.wp, u = wp.u;
    let i = this.seq.findIndex((s) => t >= s.t0 && t < s.t1);
    if (i < 0) i = t < 0 ? 0 : this.seq.length - 1;
    const cur = this.seq[i], next = this.seq[i + 1], prev = this.seq[i - 1];
    let A = cur.w, B = null, mode = 0, p = 0;
    u.uRadial.value = 0; u.uPixel.value = 1; u.uGlitch.value = 0; u.uRim.value = 0;
    // which transition window are we in?
    let tr = null, T = 0, from = null, to = null;
    if (next && cur.out && cur.out.type !== 'cut' && t >= cur.t1 - (cur.out.pre ?? 0.2)) { tr = cur.out; T = cur.t1; from = cur.w; to = next.w; }
    else if (prev && prev.out && prev.out.type !== 'cut' && t < cur.t0 + (prev.out.post ?? 0)) { tr = prev.out; T = cur.t0; from = prev.w; to = cur.w; }
    if (tr) {
      const pre = tr.pre ?? 0.2, post = tr.post ?? 0;
      p = clamp((t - (T - pre)) / (pre + post));
      const beforeCut = t < T;
      switch (tr.type) {
        case 'portal': {
          from.update(t); to.update(t);
          A = from; B = to; mode = 1;
          const k = clamp((t - (T - pre)) / pre);
          const pr = from.portal ? from.portal(t) : { uv: new THREE.Vector2(0.5, 0.5), r: 0.05 };
          const r0 = Math.max(pr.r, 0.01);
          u.uCenter.value.copy(pr.uv);
          u.uRadius.value = r0 * Math.exp(Math.log(1.6 / r0) * easeInCubic(k));
          u.uShape.value = tr.shape ?? 0;
          u.uRim.value = 1 - k * 0.6; u.uRimCol.value.set(tr.rim || '#ffffff');
          u.uRadial.value = 0.12 * easeInCubic(k);
          if (!beforeCut) { A = to; B = null; mode = 0; }
          break;
        }
        case 'whip': {
          from.update(t); to.update(t);
          A = from; B = to; mode = 2; u.uP.value = easeInOutCubic(p); u.uDir.value.set(...tr.dir);
          break;
        }
        case 'glitch': {
          from.update(t); to.update(t);
          A = from; B = to; mode = 4; u.uP.value = p; u.uGlitch.value = Math.sin(Math.PI * p) * 0.9;
          break;
        }
        case 'pixel': {
          const s = 1 - Math.abs(p * 2 - 1);
          const steps = [1, 2, 4, 8, 16, 32, 54];
          u.uPixel.value = steps[Math.min(steps.length - 1, Math.floor(easeInCubic(s) * steps.length))];
          A = beforeCut ? from : to; A.update(t); mode = 0;
          break;
        }
        case 'zoomblur': {
          const s = 1 - Math.abs(p * 2 - 1);
          u.uCenter.value.set(0.5, 0.5);
          u.uRadial.value = 0.55 * easeInCubic(s);
          A = beforeCut ? from : to; A.update(t); mode = 0;
          break;
        }
        case 'iris': {
          from.update(t); to.update(t);
          A = from; B = to; mode = 5; u.uP.value = beforeCut ? 0.25 : 0.75;
          u.uShape.value = tr.shape ?? 0; u.uCenter.value.set(0.5, 0.5);
          const k = beforeCut ? 1 - clamp((t - (T - pre)) / pre) : clamp((t - T) / post);
          u.uRadius.value = 1.3 * easeInOutCubic(k);
          break;
        }
        default: A.update(t);
      }
    } else {
      A.update(t);
    }
    wp.A = A; wp.B = B; u.uMode.value = mode; u.uTime.value = t;
    if (mode === 0 && tr && tr.type !== 'pixel' && tr.type !== 'zoomblur') { /* nothing */ }

    // ---- global camera language: punches on bars/beats, shakes, flashes, RGB split
    const beat = this.beat;
    const zoom = 1 + 0.022 * beat.barPulse(t, 6) + 0.008 * beat.pulse(t, 10) + this.ev(t, 'zoom');
    u.uZoom.value = zoom;
    const sh = this.ev(t, 'shake') + 0.0006;
    u.uShake.value.set(fbm1(t * 18, 3) * sh * 2, fbm1(t * 18, 9) * sh * 2);
    u.uRot.value = fbm1(t * 9, 5) * this.ev(t, 'shake') * 2.5;
    u.uRGB.value = this.ev(t, 'rgb') + 1.2 * beat.barPulse(t, 8);
    const [fl, fc] = this.flash(t);
    u.uFlash.value = clamp(fl) ** 2; u.uFlashCol.value.set(fc);
    const g = this.ctx.grade.uniforms;
    g.uTime.value = t;
    g.uCA.value = 0.0035 + 0.01 * beat.barPulse(t, 7) + this.ev(t, 'rgb') * 0.0009;
    // bloom breathes with the music
    this.ctx.bloom.strength = 0.42 + 0.2 * beat.env(t) + 0.3 * clamp(fl);
    // fade out at the very end (loop point)
    g.uLift.value = 0;
    const fadeOut = smooth(44.55, 45.0, t);
    u.uFlash.value = Math.max(u.uFlash.value * (1 - fadeOut), 0);
    if (fadeOut > 0) { u.uFlashCol.value.set('#000000'); u.uFlash.value = fadeOut; }
  }
}
