// The edit: which world is on screen when, how we travel between worlds, and global camera FX.
import * as THREE from 'three';
import { Beat, clamp, easeInCubic, easeInOutCubic, easeOutCubic, fbm1, smooth } from './util.js';
import * as H from './worlds/hakari.js';
import * as K from './worlds/kirara.js';
import * as K2 from './worlds/kirara2.js';

export class Director {
  constructor(ctx) {
    this.ctx = ctx;
    ctx.beat = this.beat = new Beat(ctx.tl);
    const mk = (Cls) => new Cls(ctx);
    // [world, start, end, transition into NEXT world]
    this.seq = [
      // ---- Hakari: casino magic
      { w: mk(H.Intro), t0: 0.0, t1: 1.75, out: { type: 'domain', pre: 0.5, post: 0.32, rim: '#2bff88', center: [0.5, 0.56] } },
      { w: mk(H.DominioH), t0: 1.75, t1: 3.783, out: { type: 'zoomblur', pre: 0.2, post: 0.25 } },
      { w: mk(H.Revolver), t0: 3.783, t1: 8.067, out: { type: 'spin', pre: 0.3, post: 0.3 } },
      { w: mk(H.Poker), t0: 8.067, t1: 10.203, out: { type: 'portal', pre: 0.5, shape: 3, rim: '#ff5fd0' } },
      { w: mk(H.Musa), t0: 10.203, t1: 12.55, out: { type: 'whip', pre: 0.15, post: 0.15, dir: [-1, 0] } },
      { w: mk(H.Dados), t0: 12.55, t1: 14.499, out: { type: 'glitch', pre: 0.13, post: 0.13 } },
      { w: mk(H.CasinoDia), t0: 14.499, t1: 16.647, out: { type: 'portal', pre: 0.35, shape: 2, rim: '#ffe68a' } },
      { w: mk(H.Moneda), t0: 16.647, t1: 19.25, out: { type: 'domain', pre: 0.5, post: 0.32, rim: '#ff5fd0' } },
      // ---- Kirara: constellations (chorus 1)
      { w: mk(K.DominioK), t0: 19.25, t1: 20.942, out: { type: 'pixel', pre: 0.16, post: 0.16 } },
      { w: mk(K.Jackpot), t0: 20.942, t1: 23.067, out: { type: 'spin', pre: 0.3, post: 0.35 } },
      { w: mk(K.Suerte), t0: 23.067, t1: 27.363, out: { type: 'portal', pre: 0.45, shape: 3, rim: '#b794ff' } },
      { w: mk(K.Musica), t0: 27.363, t1: 31.647, out: { type: 'glitch', pre: 0.14, post: 0.14 } },
      { w: mk(K.Tension), t0: 31.647, t1: 33.783, out: { type: 'whip', pre: 0.15, post: 0.15, dir: [0, -1] } },
      { w: mk(K.Constelacion), t0: 33.783, t1: 35.931, out: { type: 'zoomblur', pre: 0.2, post: 0.25 } },
      { w: mk(K.Conexion), t0: 35.931, t1: 38.067, out: { type: 'portal', pre: 0.45, shape: 1, rim: '#ff9cf0' } },
      { w: mk(K.Titulo), t0: 38.067, t1: 40.227, out: { type: 'spin', pre: 0.3, post: 0.35 } },
      // ---- chorus 2: everything at once
      { w: mk(K2.Zodiaco), t0: 40.227, t1: 44.511, out: { type: 'whip', pre: 0.15, post: 0.15, dir: [1, 0] } },
      { w: mk(K2.Vinilo), t0: 44.511, t1: 48.795, out: { type: 'glitch', pre: 0.14, post: 0.14 } },
      { w: mk(K2.Choque), t0: 48.795, t1: 50.943, out: { type: 'domain', pre: 0.4, post: 0.3, rim: '#ffffff', center: [0.5, 0.52] } },
      { w: mk(K2.Constelaciones), t0: 50.943, t1: 53.079, out: { type: 'zoomblur', pre: 0.15, post: 0.25 } },
      { w: mk(K2.Union), t0: 53.079, t1: 55.238, out: { type: 'zoomblur', pre: 0.22, post: 0.25 } },
      { w: mk(K2.Final), t0: 55.238, t1: 58.4, out: null },
    ];
    // global punctual effects: [time, kind, amount, decay, color]
    // punches on the strong words: [time, kind, amount, decay, colour]
    this.events = [
      [1.63, 'zoom', 0.05, 7], [2.33, 'zoom', 0.06, 7], [2.33, 'rgb', 8, 6],
      [5.12, 'flash', 0.25, 9, '#ffe9a8'], [5.12, 'zoom', 0.05, 7],
      [6.86, 'zoom', 0.05, 8], [6.86, 'shake', 0.006, 6], [7.55, 'rgb', 8, 6],
      [7.80, 'flash', 0.4, 7, '#ff2e4c'], [7.80, 'shake', 0.02, 5], [7.80, 'rgb', 14, 5], [7.80, 'zoom', 0.1, 6],
      [9.97, 'flash', 0.3, 8, '#ffe68a'], [9.97, 'zoom', 0.07, 7],
      [11.80, 'flash', 0.3, 8, '#ff9cf0'], [11.80, 'zoom', 0.06, 7],
      [13.02, 'zoom', 0.05, 7], [13.02, 'shake', 0.006, 6],
      [13.96, 'flash', 0.3, 8, '#fff1a8'], [13.96, 'zoom', 0.07, 7],
      [16.14, 'flash', 0.35, 7, '#ffe68a'], [16.14, 'zoom', 0.08, 6],
      [18.22, 'flash', 0.3, 8, '#ff9cf0'], [18.22, 'zoom', 0.06, 7],
      [19.91, 'flash', 0.45, 7, '#ff9cf0'], [19.91, 'rgb', 10, 5], [19.91, 'zoom', 0.1, 6],
      [20.67, 'flash', 0.35, 8, '#ffe68a'], [20.67, 'shake', 0.01, 6], [20.67, 'zoom', 0.08, 6],
      [21.35, 'zoom', 0.03, 9], [21.35, 'shake', 0.004, 8], [21.8, 'zoom', 0.03, 9], [21.8, 'shake', 0.004, 8],
      [22.25, 'flash', 0.6, 6, '#ffffff'], [22.25, 'shake', 0.025, 4], [22.25, 'rgb', 18, 4], [22.25, 'zoom', 0.15, 5],
      [23.88, 'zoom', 0.06, 7], [23.88, 'rgb', 8, 6],
      [25.48, 'flash', 0.3, 8, '#c4b5fd'], [25.58, 'zoom', 0.05, 8],
      [28.07, 'flash', 0.25, 9, '#ff9cf0'], [28.07, 'zoom', 0.06, 7], [29.48, 'zoom', 0.05, 8],
      [29.9, 'flash', 0.2, 9, '#ff7ae0'],
      [32.55, 'rgb', 6, 4], [32.85, 'rgb', 8, 4], [33.1, 'shake', 0.006, 6],
      [33.25, 'flash', 0.5, 6, '#ffffff'], [33.25, 'shake', 0.03, 4], [33.25, 'rgb', 20, 4], [33.25, 'zoom', 0.14, 5],
      [33.81, 'flash', 0.25, 9, '#fff0fb'], [33.81, 'zoom', 0.05, 7],
      [35.15, 'flash', 0.25, 8, '#c4b5fd'], [35.15, 'zoom', 0.05, 7],
      [36.47, 'flash', 0.25, 9, '#ff9cf0'], [36.47, 'zoom', 0.07, 7],
      [37.54, 'flash', 0.4, 7, '#ff9cf0'], [37.54, 'rgb', 10, 5], [37.54, 'zoom', 0.08, 6],
      [38.07, 'flash', 0.3, 8, '#ffffff'], [38.07, 'zoom', 0.08, 6],
      [41.03, 'zoom', 0.06, 7], [41.03, 'rgb', 8, 6],
      [42.87, 'flash', 0.4, 7, '#ff9cf0'], [42.87, 'shake', 0.01, 6], [42.87, 'zoom', 0.1, 6],
      [45.22, 'flash', 0.2, 9, '#ffe68a'], [45.22, 'zoom', 0.06, 7],
      [48.85, 'flash', 0.45, 6, '#ffffff'], [48.85, 'shake', 0.02, 5], [48.85, 'rgb', 14, 5], [48.85, 'zoom', 0.1, 6],
      [49.72, 'shake', 0.012, 6], [49.72, 'rgb', 10, 6],
      [50.40, 'flash', 0.5, 6, '#ffffff'], [50.40, 'shake', 0.03, 4], [50.40, 'rgb', 22, 4], [50.40, 'zoom', 0.14, 5],
      [50.95, 'zoom', 0.05, 7],
      [52.2, 'zoom', 0.03, 9], [52.37, 'zoom', 0.03, 9], [52.54, 'zoom', 0.04, 9], [52.54, 'flash', 0.15, 10, '#c4b5fd'],
      [54.2, 'zoom', 0.03, 9], [54.45, 'zoom', 0.03, 9],
      [54.69, 'flash', 0.4, 7, '#fff0fb'], [54.69, 'shake', 0.025, 4], [54.69, 'rgb', 18, 4], [54.69, 'zoom', 0.15, 5],
      [55.25, 'flash', 0.35, 7, '#fff1a8'], [55.25, 'zoom', 0.1, 6], [55.62, 'zoom', 0.05, 7], [56.0, 'rgb', 6, 6],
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
        case 'domain': {
          // an ink drop with a burning rim appears, hesitates, then floods the screen; B lives inside it
          from.update(t); to.update(t);
          A = from; B = to; mode = 6;
          if (tr.center) u.uCenter.value.set(...tr.center);
          else u.uCenter.value.copy(from.portal ? from.portal(Math.min(t, T)).uv : new THREE.Vector2(0.5, 0.5));
          u.uRadius.value = 0.012 + 0.085 * easeOutCubic(clamp(p / 0.35)) + 0.78 * easeInCubic(clamp((p - 0.28) / 0.72));
          u.uP.value = p;
          u.uRim.value = 1 - smooth(0.82, 1, p);
          u.uRimCol.value.set(tr.rim || '#ffffff');
          break;
        }
        case 'spin': {
          from.update(t); to.update(t);
          A = from; B = to; mode = 7; u.uP.value = easeInOutCubic(p);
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
    const fadeOut = smooth(57.55, 58.2, t);
    u.uFlash.value = Math.max(u.uFlash.value * (1 - fadeOut), 0);
    if (fadeOut > 0) { u.uFlashCol.value.set('#000000'); u.uFlash.value = fadeOut; }
  }
}
