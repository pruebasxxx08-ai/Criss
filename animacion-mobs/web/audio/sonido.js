// Efectos de sonido hechos 100% con código (Web Audio). Sin archivos, sin copyright.
// Cada evento de la animación ({t, tipo, pan, vol}) dispara una receta de sonido.
import { azar, ruido } from '../motor/util.js';

const SR = 48000;

// ---------- Ayudantes ----------

function bufferRuido(ctx, seg, semilla) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seg), ctx.sampleRate);
  const d = b.getChannelData(0);
  const r = azar(semilla);
  for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
  return b;
}

function respuestaImpulso(ctx, seg) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seg);
  const b = ctx.createBuffer(2, len, sr);
  const r = azar(77);
  const pre = Math.floor(sr * 0.018);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sr;
      const env = Math.exp((-t * 6.9) / (seg * 0.8)) * Math.min(1, t / 0.01);
      lp += (r() * 2 - 1 - lp) * 0.3;
      d[i] = lp * env;
    }
  }
  return b;
}

function crearBus(ctx) {
  const master = ctx.createGain();
  master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -15;
  comp.knee.value = 8;
  comp.ratio.value = 3.5;
  comp.attack.value = 0.004;
  comp.release.value = 0.2;
  master.connect(comp);
  comp.connect(ctx.destination);
  const reverb = ctx.createConvolver();
  reverb.buffer = respuestaImpulso(ctx, 2.8);
  const rev = ctx.createGain();
  rev.gain.value = 0.5;
  reverb.connect(rev);
  rev.connect(master);
  return { ctx, master, reverb, ruido: bufferRuido(ctx, 3, 7), rnd: azar(4242) };
}

// Salida con paneo (izquierda/derecha), volumen y eco.
function salida(bus, { pan = 0, vol = 1, rev = 0.25 } = {}) {
  const { ctx } = bus;
  const g = ctx.createGain();
  g.gain.value = vol;
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  g.connect(p);
  p.connect(bus.master);
  if (rev > 0) {
    const s = ctx.createGain();
    s.gain.value = rev;
    p.connect(s);
    s.connect(bus.reverb);
  }
  return { entrada: g, panner: p };
}

function env(param, t0, pts) {
  const T = (x) => Math.max(0, x); // Web Audio no acepta tiempos negativos
  param.setValueAtTime(pts[0][1], T(t0 + pts[0][0]));
  for (let i = 1; i < pts.length; i++) {
    const [dt, v, modo] = pts[i];
    if (modo === 'exp') param.exponentialRampToValueAtTime(Math.max(v, 1e-5), T(t0 + dt));
    else param.linearRampToValueAtTime(v, T(t0 + dt));
  }
}

function ganancia(ctx, v = 0) {
  const g = ctx.createGain();
  g.gain.value = v;
  return g;
}

function filtro(ctx, tipo, f, q = 0.7) {
  const b = ctx.createBiquadFilter();
  b.type = tipo;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}

function fuenteRuido(bus, t, dur) {
  const s = bus.ctx.createBufferSource();
  s.buffer = bus.ruido;
  s.loop = true;
  s.start(Math.max(0, t), bus.rnd() * 2);
  s.stop(Math.max(0, t) + dur + 0.05);
  return s;
}

function osc(ctx, tipo, f, t, dur) {
  const o = ctx.createOscillator();
  o.type = tipo;
  o.frequency.value = f;
  o.start(Math.max(0, t));
  o.stop(Math.max(0, t) + dur + 0.05);
  return o;
}

// Ruido filtrado con barrido de frecuencia y envolvente de volumen.
function soplido(bus, out, t, { dur, f0, f1, q = 1, tipo = 'bandpass', g = 0.1, ataque = 0.02, forma = null }) {
  const { ctx } = bus;
  const n = fuenteRuido(bus, t, dur);
  const fl = filtro(ctx, tipo, f0, q);
  fl.frequency.setValueAtTime(f0, Math.max(0, t));
  fl.frequency.exponentialRampToValueAtTime(f1, Math.max(0.001, t + dur));
  const ga = ganancia(ctx, 0);
  env(ga.gain, t, forma || [[0, 0], [ataque, g], [dur, 0.0001, 'exp']]);
  n.connect(fl);
  fl.connect(ga);
  ga.connect(out);
}

// Tono con barrido.
function tono(bus, out, t, { dur, f0, f1 = f0, tipo = 'sine', g = 0.1, ataque = 0.005 }) {
  const { ctx } = bus;
  const o = osc(ctx, tipo, f0, t, dur);
  if (f1 !== f0) {
    o.frequency.setValueAtTime(f0, Math.max(0, t));
    o.frequency.exponentialRampToValueAtTime(f1, Math.max(0.001, t + dur));
  }
  const ga = ganancia(ctx, 0);
  env(ga.gain, t, [[0, 0], [ataque, g], [dur, 0.0001, 'exp']]);
  o.connect(ga);
  ga.connect(out);
}

// Chasquido de hueso.
function chasquido(bus, out, t, { f = 2000, g = 0.1, dur = 0.02 } = {}) {
  tono(bus, out, t, { dur, f0: f, f1: f * 0.55, tipo: 'triangle', g, ataque: 0.0008 });
  soplido(bus, out, t, { dur: dur * 0.7, f0: f * 1.7, f1: f * 1.2, q: 2.5, g: g * 0.9, ataque: 0.0005 });
  tono(bus, out, t, { dur: 0.045, f0: f * 0.22, f1: f * 0.16, g: g * 0.35, ataque: 0.001 });
}

function cascabel(bus, out, t, { n = 10, dur = 0.38, f = [1300, 2600], g = 0.1 } = {}) {
  const r = bus.rnd;
  let tt = t;
  for (let i = 0; i < n; i++) {
    chasquido(bus, out, tt, { f: r.rango(f[0], f[1]), g: g * r.rango(0.45, 1) });
    tt += (r.rango(0.5, 1.5) * dur) / n;
  }
}

// Cuerda pulsada (Karplus-Strong) para el arco.
function bufferCuerda(ctx, f, dur, semilla) {
  const sr = ctx.sampleRate;
  const N = Math.round(sr / f);
  const len = Math.floor(sr * dur);
  const b = ctx.createBuffer(1, len, sr);
  const d = b.getChannelData(0);
  const r = azar(semilla);
  for (let i = 0; i <= N; i++) d[i] = r() * 2 - 1;
  for (let i = N + 1; i < len; i++) d[i] = 0.4975 * (d[i - N] + d[i - N - 1]);
  return b;
}

function grava(bus, out, t, { n = 18, dur = 0.6, g = 0.05 } = {}) {
  const r = bus.rnd;
  for (let i = 0; i < n; i++) {
    const u = r();
    const tt = t + u * u * dur;
    chasquido(bus, out, tt, { f: r.rango(2500, 5200), g: g * (1 - u) * r.rango(0.4, 1), dur: 0.008 });
  }
}

// ---------- Ambiente ----------

function ambiente(bus, cfg, eventos) {
  const { ctx } = bus;
  const dur = cfg.duracion;
  const inicioRitual = eventos.find((e) => e.tipo === 'ritual')?.t ?? 0.3;
  const fin = eventos.find((e) => e.tipo === 'fin')?.t ?? dur - 0.8;

  // Viento (dos capas a los lados)
  for (const [pan, f, semilla, vol] of [
    [-0.55, 420, 1, 0.09],
    [0.55, 560, 2, 0.075],
  ]) {
    const n = fuenteRuido(bus, 0, dur);
    const lp = filtro(ctx, 'lowpass', f, 0.5);
    const g = ganancia(ctx, 0);
    const pasos = Math.ceil(dur * 20) + 1;
    const curva = new Float32Array(pasos);
    for (let i = 0; i < pasos; i++) {
      const t = i / 20;
      curva[i] = vol * (0.55 + 0.45 * ruido(t * 0.55, semilla)) * Math.min(1, t / 0.4) * Math.min(1, (dur - t) / 0.4 + 0.05);
    }
    g.gain.setValueCurveAtTime(curva, 0, dur);
    n.connect(lp);
    lp.connect(g);
    g.connect(salida(bus, { pan, rev: 0.12 }).entrada);
  }

  // Grillos: se callan cuando empieza la magia y vuelven al final
  const grillo = (t0, t1, pan, f, semilla, vol) => {
    if (t1 - t0 < 0.12) return;
    const r = azar(semilla);
    const o = osc(ctx, 'sine', f, t0, t1 - t0);
    const am = ganancia(ctx, 0);
    let t = t0 + r.rango(0, 0.25);
    while (t < t1 - 0.12) {
      for (let k = 0; k < 3; k++) {
        const a = t + k * 0.045;
        am.gain.setValueAtTime(0, a);
        am.gain.linearRampToValueAtTime(vol, a + 0.006);
        am.gain.setValueAtTime(vol, a + 0.018);
        am.gain.linearRampToValueAtTime(0, a + 0.026);
      }
      t += r.rango(0.5, 0.9);
    }
    o.connect(am);
    am.connect(salida(bus, { pan, rev: 0.35 }).entrada);
  };
  grillo(0, inicioRitual + 0.1, -0.6, 4400, 11, 0.014);
  grillo(0.12, inicioRitual + 0.2, 0.65, 4750, 12, 0.011);
  grillo(fin + 0.5, dur, -0.6, 4400, 13, 0.014);
  grillo(fin + 0.65, dur, 0.65, 4750, 14, 0.011);

  // Dron oscuro durante la magia
  const g = ganancia(ctx, 0);
  env(g.gain, 0, [
    [0, 0], [inicioRitual, 0], [inicioRitual + 2, 0.04], [fin - 0.8, 0.038], [fin, 0.06], [Math.min(dur, fin + 1.3), 0],
  ]);
  const lp = filtro(ctx, 'lowpass', 240, 2.5);
  const hp = filtro(ctx, 'highpass', 45, 0.7); // sin retumbo grave que tape lo demás
  const pasos = Math.ceil(dur * 10) + 1;
  const curva = new Float32Array(pasos);
  for (let i = 0; i < pasos; i++) curva[i] = 200 + 140 * (0.5 + 0.5 * ruido((i / 10) * 0.8, 9));
  lp.frequency.setValueCurveAtTime(curva, 0, dur);
  for (const [f, tipo] of [
    [55, 'sawtooth'], [55.4, 'sawtooth'], [82.4, 'sawtooth'], [110.3, 'triangle'],
  ]) {
    const o = osc(ctx, tipo, f, inicioRitual, dur - inicioRitual);
    o.connect(lp);
  }
  lp.connect(hp);
  hp.connect(g);
  g.connect(salida(bus, { rev: 0.45 }).entrada);

  // Coro etéreo muy suave (La menor)
  const gc = ganancia(ctx, 0);
  env(gc.gain, 0, [
    [0, 0], [inicioRitual + 0.5, 0], [inicioRitual + 2.5, 0.02], [fin, 0.02], [Math.min(dur, fin + 1.0), 0],
  ]);
  const lpc = filtro(ctx, 'lowpass', 1400, 0.7);
  [220, 261.6, 329.6, 440.4].forEach((f, i) => {
    const o = osc(ctx, 'triangle', f, inicioRitual, dur - inicioRitual);
    const vib = osc(ctx, 'sine', 4.5 + i * 0.4, inicioRitual, dur - inicioRitual);
    const vg = ganancia(ctx, f * 0.004);
    vib.connect(vg);
    vg.connect(o.frequency);
    o.connect(lpc);
  });
  lpc.connect(gc);
  gc.connect(salida(bus, { rev: 0.8 }).entrada);

  // Búhos lejanos (al principio y al final)
  const buho = (t, pan) => {
    if (t > dur - 0.4) return;
    const out = salida(bus, { pan, vol: 1, rev: 0.7 }).entrada;
    const lpb = filtro(ctx, 'lowpass', 900, 0.7);
    lpb.connect(out);
    for (const [dt, largo] of [
      [0, 0.32], [0.55, 0.16], [0.76, 0.3],
    ]) {
      const a = t + dt;
      const o = osc(ctx, 'sine', 360, a, largo);
      o.frequency.setValueAtTime(385, a);
      o.frequency.linearRampToValueAtTime(345, a + largo);
      const ga = ganancia(ctx, 0);
      env(ga.gain, a, [[0, 0], [0.05, 0.04], [largo - 0.06, 0.035], [largo, 0]]);
      o.connect(ga);
      ga.connect(lpb);
    }
  };
  buho(0.05, -0.65);
  buho(fin + 0.35, 0.55);
}

// ---------- Recetas de cada evento ----------

const NOTAS = [440, 523.3, 587.3, 659.3, 784, 880];

export const SONIDOS = {
  ritual(bus, e) {
    const { t } = e;
    const dur = e.dur ?? 0.8;
    const o = salida(bus, { pan: 0, vol: e.vol, rev: 0.5 });
    tono(bus, o.entrada, t, { dur: 2.4, f0: 95, f1: 34, g: 0.55, ataque: 0.01 });
    soplido(bus, o.entrada, t, { dur: 0.5, f0: 260, f1: 80, tipo: 'lowpass', g: 0.25, ataque: 0.005 });
    // barrido brillante que sigue al círculo mientras se dibuja
    const p = salida(bus, { pan: -0.6, vol: e.vol, rev: 0.6 });
    p.panner.pan.setValueAtTime(-0.6, t);
    p.panner.pan.linearRampToValueAtTime(0.6, t + dur);
    soplido(bus, p.entrada, t, {
      dur: dur + 0.4,
      f0: 700,
      f1: 5200,
      q: 3,
      forma: [[0, 0], [dur * 0.7, 0.07], [dur + 0.4, 0.0001, 'exp']],
    });
    const r = bus.rnd;
    for (let i = 0; i < 18; i++) {
      const tt = t + (i / 18) * dur;
      tono(bus, p.entrada, tt, { dur: 0.25, f0: r.rango(2200, 5200), g: 0.025, ataque: 0.002 });
    }
    // subida (riser) y destello al cerrar el círculo
    const sub = salida(bus, { vol: e.vol, rev: 0.4 }).entrada;
    const sierra = osc(bus.ctx, 'sawtooth', 110, t, dur + 0.6);
    const lp = filtro(bus.ctx, 'lowpass', 200, 4);
    lp.frequency.setValueAtTime(200, t);
    lp.frequency.exponentialRampToValueAtTime(1800, t + dur);
    const gs = ganancia(bus.ctx, 0);
    env(gs.gain, t, [[0, 0], [dur, 0.05], [dur + 0.5, 0.0001, 'exp']]);
    sierra.connect(lp);
    lp.connect(gs);
    gs.connect(sub);
    tono(bus, sub, t + dur, { dur: 1.6, f0: 70, f1: 40, g: 0.35, ataque: 0.004 });
    tono(bus, o.entrada, t + dur, { dur: 1.4, f0: 1318.5, g: 0.035 });
    tono(bus, o.entrada, t + dur, { dur: 1.6, f0: 1975.5, g: 0.025 });
  },

  portal(bus, e) {
    const o = salida(bus, { pan: e.pan, vol: e.vol, rev: 0.6 }).entrada;
    soplido(bus, o, e.t, { dur: 0.5, f0: 1500, f1: 6000, q: 3, g: 0.045, ataque: 0.25 });
    const f = NOTAS[e.indice % NOTAS.length] / 2;
    for (const [k, g] of [
      [1, 0.045], [2, 0.02], [1.5, 0.015],
    ]) {
      const a = e.t + 0.05;
      const os = osc(bus.ctx, 'sine', f * k, a, 1.4);
      const vib = osc(bus.ctx, 'sine', 6, a, 1.4);
      const vg = ganancia(bus.ctx, f * k * 0.006);
      vib.connect(vg);
      vg.connect(os.frequency);
      const ga = ganancia(bus.ctx, 0);
      env(ga.gain, a, [[0, 0], [0.18, g], [1.4, 0.0001, 'exp']]);
      os.connect(ga);
      ga.connect(o);
    }
  },

  emerger(bus, e) {
    const o = salida(bus, { pan: e.pan, vol: e.vol, rev: 0.3 }).entrada;
    const { t } = e;
    soplido(bus, o, t - 0.15, { dur: 0.9, f0: 180, f1: 90, tipo: 'lowpass', g: 0.38, ataque: 0.15 });
    tono(bus, o, t - 0.1, { dur: 0.7, f0: 48, f1: 36, g: 0.3, ataque: 0.08 });
    const r = bus.rnd;
    for (let i = 0; i < 9; i++) chasquido(bus, o, t - 0.12 + r() * 0.3, { f: r.rango(700, 1600), g: 0.07, dur: 0.012 });
    soplido(bus, o, t, { dur: 0.75, f0: 250, f1: 2400, q: 1.4, g: 0.12, ataque: 0.25 });
    soplido(bus, o, t + 0.02, { dur: 0.3, f0: 1200, f1: 500, tipo: 'lowpass', g: 0.22, ataque: 0.004 });
    grava(bus, o, t + 0.05, { n: 22, dur: 0.75, g: 0.06 });
  },

  ojos(bus, e) {
    const o = salida(bus, { pan: e.pan, vol: e.vol, rev: 0.55 }).entrada;
    const { t } = e;
    soplido(bus, o, t, { dur: 0.22, f0: 500, f1: 2600, q: 1.2, g: 0.09, ataque: 0.03 });
    const f = NOTAS[(e.indice + 2) % NOTAS.length] * 2;
    tono(bus, o, t + 0.04, { dur: 1.0, f0: f, g: 0.035, ataque: 0.004 });
    tono(bus, o, t + 0.04, { dur: 1.1, f0: f * 1.5, g: 0.02, ataque: 0.004 });
    cascabel(bus, o, t - 0.15, { n: 14, dur: 0.5, g: 0.12 });
  },

  aterrizar(bus, e) {
    const o = salida(bus, { pan: e.pan, vol: e.vol, rev: 0.2 }).entrada;
    tono(bus, o, e.t, { dur: 0.18, f0: 120, f1: 55, g: 0.3, ataque: 0.002 });
    soplido(bus, o, e.t, { dur: 0.15, f0: 500, f1: 200, tipo: 'lowpass', g: 0.18, ataque: 0.002 });
    grava(bus, o, e.t, { n: 8, dur: 0.3, g: 0.04 });
    cascabel(bus, o, e.t, { n: 4, dur: 0.12, g: 0.06 });
  },

  cascabel(bus, e) {
    const o = salida(bus, { pan: e.pan, vol: e.vol, rev: 0.35 }).entrada;
    cascabel(bus, o, e.t, { n: 9, dur: 0.3, g: 0.09 });
  },

  levantar(bus, e) {
    const o = salida(bus, { pan: e.pan, vol: e.vol, rev: 0.3 }).entrada;
    cascabel(bus, o, e.t, { n: 5, dur: 0.35, g: 0.07, f: [900, 1800] });
    soplido(bus, o, e.t, { dur: 0.4, f0: 300, f1: 900, q: 0.9, g: 0.04, ataque: 0.15 });
  },

  tensar(bus, e) {
    const { ctx } = bus;
    const o = salida(bus, { pan: e.pan, vol: e.vol, rev: 0.25 }).entrada;
    const dur = 0.6;
    const n = fuenteRuido(bus, e.t, dur);
    const bp = filtro(ctx, 'bandpass', 500, 9);
    bp.frequency.setValueAtTime(500, e.t);
    bp.frequency.exponentialRampToValueAtTime(1150, e.t + dur);
    const ga = ganancia(ctx, 0);
    env(ga.gain, e.t, [[0, 0], [0.08, 0.07], [dur - 0.1, 0.09], [dur, 0]]);
    const trinquete = osc(ctx, 'square', 26, e.t, dur);
    const tg = ganancia(ctx, 0.5);
    trinquete.connect(tg);
    const mod = ganancia(ctx, 0.5);
    tg.connect(mod.gain);
    n.connect(bp);
    bp.connect(mod);
    mod.connect(ga);
    ga.connect(o);
    tono(bus, o, e.t, { dur, f0: 70, f1: 100, tipo: 'sawtooth', g: 0.015, ataque: 0.2 });
  },

  disparo(bus, e) {
    const { ctx } = bus;
    const o = salida(bus, { pan: e.pan, vol: e.vol, rev: 0.3 }).entrada;
    const s = ctx.createBufferSource();
    s.buffer = bufferCuerda(ctx, 98 + bus.rnd() * 12, 0.7, 5 + Math.floor(e.t * 100));
    const ga = ganancia(ctx, 0.32);
    const lp = filtro(ctx, 'lowpass', 2600, 0.7);
    s.connect(lp);
    lp.connect(ga);
    ga.connect(o);
    s.start(e.t);
    soplido(bus, o, e.t, { dur: 0.03, f0: 3500, f1: 2500, tipo: 'highpass', g: 0.25, ataque: 0.001 });
    tono(bus, o, e.t, { dur: 0.1, f0: 170, f1: 85, g: 0.2, ataque: 0.001 });
  },

  flecha(bus, e) {
    // la flecha pasa zumbando junto a la cámara (efecto Doppler)
    const t = e.t;
    const lado = e.lado || 1;
    const p = salida(bus, { pan: e.pan, vol: 1, rev: 0.15 });
    p.panner.pan.setValueAtTime(e.pan * 0.5, t - 0.3);
    p.panner.pan.linearRampToValueAtTime(lado * 0.9, t + 0.05);
    soplido(bus, p.entrada, t - 0.3, {
      dur: 0.48,
      f0: 3600,
      f1: 1100,
      q: 2.5,
      forma: [[0, 0], [0.22, 0.06], [0.3, 0.34], [0.48, 0.0001, 'exp']],
    });
    const { ctx } = bus;
    const o = osc(ctx, 'sine', 1900, t - 0.3, 0.45);
    o.frequency.setValueAtTime(1900, t - 0.3);
    o.frequency.exponentialRampToValueAtTime(800, t + 0.15);
    const ga = ganancia(ctx, 0);
    env(ga.gain, t - 0.3, [[0, 0], [0.25, 0.012], [0.3, 0.05], [0.45, 0.0001, 'exp']]);
    o.connect(ga);
    ga.connect(p.entrada);
  },

  golpe(bus, e) {
    const o = salida(bus, { pan: e.pan, vol: e.vol, rev: 0.35 }).entrada;
    soplido(bus, o, e.t, { dur: 0.04, f0: 4000, f1: 1800, tipo: 'highpass', g: 0.28, ataque: 0.001 });
    tono(bus, o, e.t, { dur: 0.16, f0: 150, f1: 60, g: 0.26, ataque: 0.001 });
    cascabel(bus, o, e.t, { n: 5, dur: 0.1, g: 0.12, f: [1800, 3200] });
  },

  puf(bus, e) {
    const o = salida(bus, { pan: e.pan, vol: e.vol, rev: 0.5 }).entrada;
    soplido(bus, o, e.t, { dur: 0.55, f0: 4500, f1: 250, tipo: 'lowpass', g: 0.38, ataque: 0.006 });
    tono(bus, o, e.t, { dur: 0.35, f0: 75, f1: 40, g: 0.25, ataque: 0.004 });
    const f = NOTAS[e.indice % NOTAS.length] * 2;
    for (const k of [1, 0.75, 0.5]) tono(bus, o, e.t + 0.02, { dur: 0.75, f0: f * k * 2, f1: f * k, g: 0.022, ataque: 0.01 });
  },

  derrumbe(bus, e) {
    const o = salida(bus, { pan: e.pan, vol: e.vol, rev: 0.3 }).entrada;
    const r = bus.rnd;
    for (let i = 0; i < 26; i++) {
      const u = r();
      chasquido(bus, o, e.t + u * 0.75, { f: 2600 - u * 1500 + r.rango(-300, 300), g: 0.08 * (1 - u * 0.7), dur: 0.016 });
    }
  },

  fin(bus, e) {
    const o = salida(bus, { pan: 0, vol: 1, rev: 0.6 }).entrada;
    soplido(bus, o, e.t - 0.35, {
      dur: 0.5,
      f0: 300,
      f1: 1600,
      q: 1,
      forma: [[0, 0], [0.33, 0.07], [0.5, 0.0001, 'exp']],
    });
    tono(bus, o, e.t, { dur: 1.8, f0: 62, f1: 30, g: 0.45, ataque: 0.005 });
    soplido(bus, o, e.t, { dur: 0.9, f0: 5000, f1: 300, q: 1.5, g: 0.06, ataque: 0.01 });
  },
};

// ---------- Render ----------

export async function renderizarAudio(eventos, cfg) {
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * cfg.duracion), SR);
  const bus = crearBus(ctx);
  ambiente(bus, cfg, eventos);
  for (const e of eventos) {
    const receta = SONIDOS[e.tipo];
    if (receta) receta(bus, { pan: 0, vol: 1, ...e });
  }
  const buffer = await ctx.startRendering();
  return buffer;
}

// AudioBuffer -> WAV 16 bits (normalizado a -1 dB)
export function aWav(buffer) {
  const L = buffer.getChannelData(0);
  const R = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : L;
  const n = buffer.length;
  let pico = 1e-6;
  for (let i = 0; i < n; i++) pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i]));
  const k = 0.89 / pico;
  const datos = new DataView(new ArrayBuffer(44 + n * 4));
  const txt = (o, s) => [...s].forEach((c, i) => datos.setUint8(o + i, c.charCodeAt(0)));
  txt(0, 'RIFF');
  datos.setUint32(4, 36 + n * 4, true);
  txt(8, 'WAVE');
  txt(12, 'fmt ');
  datos.setUint32(16, 16, true);
  datos.setUint16(20, 1, true);
  datos.setUint16(22, 2, true);
  datos.setUint32(24, buffer.sampleRate, true);
  datos.setUint32(28, buffer.sampleRate * 4, true);
  datos.setUint16(32, 4, true);
  datos.setUint16(34, 16, true);
  txt(36, 'data');
  datos.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) {
    datos.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i] * k)) * 32767, true);
    datos.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i] * k)) * 32767, true);
  }
  return { wav: datos.buffer, pico };
}
