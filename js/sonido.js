/* Sonidos hechos con WebAudio, sin archivos que descargar.
   Cada regalo tiene el suyo. El navegador solo deja sonar después de un toque. */
(function (GP) {
  'use strict';

  let ctx = null;
  let salida = null;
  let siseo = null; // ruido blanco para golpes, spray, mar...
  const ultimo = {};

  /** Una nota que puede deslizarse de f a `a`. */
  function nota(f, dura, { a = f, forma = 'sine', vol = 0.2, en = 0, ataque = 0.005, grave = 0, tiembla = 0 } = {}) {
    const t = ctx.currentTime + en;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = forma;
    o.frequency.setValueAtTime(f, t);
    if (a !== f) o.frequency.exponentialRampToValueAtTime(a, t + dura);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    let fin = o;
    if (grave) {
      const q = ctx.createBiquadFilter();
      q.type = 'lowpass';
      q.frequency.value = grave;
      fin = o.connect(q);
    }
    if (tiembla) { // gruñido: el volumen vibra muy rápido
      const m = ctx.createGain();
      const l = ctx.createOscillator();
      const p = ctx.createGain();
      m.gain.value = 0.55;
      p.gain.value = 0.45;
      l.frequency.value = tiembla;
      l.connect(p).connect(m.gain);
      l.start(t);
      l.stop(t + dura + 0.05);
      fin = fin.connect(m);
    }
    fin.connect(g).connect(salida);
    o.start(t);
    o.stop(t + dura + 0.05);
  }
  /** Ruido filtrado que se mueve de f a `a`. */
  function ruido(dura, { f = 1000, a = f, tipo = 'lowpass', vol = 0.2, en = 0, ataque = 0.004, q = 0.8 } = {}) {
    const t = ctx.currentTime + en;
    const s = ctx.createBufferSource();
    const b = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = siseo;
    s.loop = true;
    b.type = tipo;
    b.Q.value = q;
    b.frequency.setValueAtTime(f, t);
    if (a !== f) b.frequency.exponentialRampToValueAtTime(a, t + dura);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    s.connect(b).connect(g).connect(salida);
    s.start(t, Math.random());
    s.stop(t + dura + 0.05);
  }
  const escala = (notas, paso, dura, extra) => notas.forEach((f, i) => nota(f, dura, { ...extra, en: (extra.en || 0) + i * paso }));

  const S = {
    // Regalos
    rosa: () => escala([784, 988, 1175, 1568], 0.07, 0.4, { forma: 'triangle', vol: 0.11, en: 0.3 }),
    soldado: () => nota(420 + Math.random() * 160, 0.08, { a: 980, forma: 'triangle', vol: 0.08 }),
    helado: () => { ruido(0.2, { f: 1100, a: 180, vol: 0.32 }); escala([1319, 1760, 2093], 0.09, 0.5, { vol: 0.07, en: 0.08 }); },
    spray: () => ruido(0.24, { tipo: 'highpass', f: 4200, vol: 0.13, ataque: 0.03 }),
    dona: () => { nota(170, 0.4, { a: 460, forma: 'triangle', vol: 0.16 }); ruido(0.9, { tipo: 'bandpass', f: 220, a: 420, vol: 0.12, en: 0.3, q: 2 }); },
    rebote: () => nota(240, 0.16, { a: 560, forma: 'triangle', vol: 0.17 }),
    mordida: () => { ruido(0.07, { tipo: 'bandpass', f: 1500, vol: 0.34, q: 1.6 }); ruido(0.06, { tipo: 'bandpass', f: 900, vol: 0.26, en: 0.05, q: 1.6 }); },
    gorra: () => ruido(0.42, { tipo: 'bandpass', f: 380, a: 1900, vol: 0.13, ataque: 0.2, q: 1.4 }),
    escudo: () => { escala([392, 587, 784, 1175], 0.05, 0.85, { forma: 'triangle', vol: 0.1 }); ruido(0.5, { tipo: 'highpass', f: 6000, vol: 0.035, ataque: 0.2 }); },
    bloqueo: () => { nota(1480, 0.13, { vol: 0.05 }); nota(2217, 0.1, { vol: 0.035 }); },
    rompe: () => { ruido(0.28, { tipo: 'highpass', f: 3200, vol: 0.12 }); for (let i = 0; i < 5; i++) nota(1500 + Math.random() * 2200, 0.16, { vol: 0.035, en: i * 0.035 }); },
    confeti: () => { ruido(0.17, { f: 3600, a: 260, vol: 0.5 }); nota(150, 0.16, { a: 60, vol: 0.32 }); escala([392, 494], 0.1, 0.32, { forma: 'sawtooth', vol: 0.05, grave: 1800, en: 0.1 }); },
    mancha: () => { ruido(0.1, { tipo: 'bandpass', f: 620, vol: 0.18, q: 1.2 }); nota(260, 0.1, { a: 120, vol: 0.1 }); },
    dinero: () => { ruido(0.05, { tipo: 'bandpass', f: 2600, vol: 0.12, q: 2 }); nota(760, 0.05, { a: 420, forma: 'square', vol: 0.03 }); },
    moneda: () => { nota(1319, 0.05, { forma: 'square', vol: 0.025 }); nota(1760, 0.16, { forma: 'square', vol: 0.025, en: 0.05 }); },
    galaxia: () => {
      for (const [f, a] of [[55, 38], [82.6, 58], [110.5, 74]]) nota(f, 4.8, { a, forma: 'sawtooth', vol: 0.12, ataque: 0.9, grave: 420 });
      ruido(4.6, { tipo: 'bandpass', f: 240, a: 1500, vol: 0.14, ataque: 1.6, q: 3 });
      escala([1568, 1318, 1175, 988, 784, 659], 0.62, 1.1, { vol: 0.035, en: 0.5 });
    },
    revienta: () => { ruido(0.9, { f: 2600, a: 90, vol: 0.45 }); nota(130, 0.7, { a: 36, vol: 0.45 }); escala([1047, 1319, 1568, 2093, 2637], 0.05, 0.6, { vol: 0.055, en: 0.05 }); },
    cohete: () => { ruido(1.25, { f: 180, a: 2100, vol: 0.4, ataque: 0.45 }); nota(1900, 0.46, { a: 320, vol: 0.09, en: 1.84, ataque: 0.05 }); },
    bip: (fijo) => nota(fijo ? 1480 : 988, 0.06, { forma: 'square', vol: 0.045 }),
    explota: () => { ruido(1.7, { f: 2200, a: 50, vol: 0.85 }); nota(120, 1.1, { a: 26, vol: 0.7 }); ruido(0.12, { tipo: 'highpass', f: 2500, vol: 0.3 }); },
    leon: () => { nota(62, 0.8, { a: 96, forma: 'sawtooth', vol: 0.18, ataque: 0.3, grave: 500, tiembla: 24 }); ruido(0.7, { tipo: 'bandpass', f: 220, a: 700, vol: 0.1, ataque: 0.5 }); },
    ruge: () => {
      nota(170, 0.85, { a: 78, forma: 'sawtooth', vol: 0.5, ataque: 0.05, grave: 1300, tiembla: 31 });
      nota(113, 0.9, { a: 60, forma: 'sawtooth', vol: 0.4, ataque: 0.05, grave: 700, tiembla: 27 });
      ruido(0.8, { tipo: 'bandpass', f: 780, a: 300, vol: 0.4, ataque: 0.06, q: 0.9 });
    },
    gigante: () => { nota(70, 0.6, { a: 34, vol: 0.55 }); escala([196, 262, 330, 392, 523], 0.055, 0.3, { forma: 'sawtooth', vol: 0.06, grave: 2200 }); },
    pisada: () => { nota(78, 0.18, { a: 32, vol: 0.42 }); ruido(0.1, { f: 260, vol: 0.18 }); },
    // Batalla
    choque: (f = 0) => nota(190 + Math.random() * 60, 0.08, { a: 90, forma: 'triangle', vol: 0.05 + 0.08 * f }),
    pum: () => { ruido(0.16, { f: 1900, a: 180, vol: 0.38 }); nota(190, 0.22, { a: 46, vol: 0.4 }); },
    aterriza: () => { nota(150, 0.18, { a: 48, vol: 0.24 }); ruido(0.09, { f: 500, vol: 0.1 }); },
    marea: () => { escala([523, 392, 523, 392], 0.2, 0.2, { forma: 'sawtooth', vol: 0.07, grave: 1500 }); ruido(1.8, { f: 240, a: 1000, vol: 0.2, ataque: 0.8 }); },
    cae: () => { escala([392, 370, 349], 0.15, 0.17, { forma: 'sawtooth', vol: 0.08, grave: 1100 }); nota(330, 0.6, { a: 233, forma: 'sawtooth', vol: 0.09, grave: 1000, en: 0.45, tiembla: 7 }); ruido(0.2, { f: 1600, a: 160, vol: 0.3 }); },
    gana: () => {
      escala([523, 659, 784], 0.13, 0.2, { forma: 'square', vol: 0.055 });
      for (const f of [523, 659, 784, 1047]) nota(f, 1.3, { forma: 'triangle', vol: 0.1, en: 0.42, ataque: 0.02 });
      ruido(1.2, { tipo: 'highpass', f: 5000, vol: 0.05, en: 0.42 });
    },
    // Interfaz
    une: () => escala([659, 988], 0.09, 0.24, { forma: 'triangle', vol: 0.14 }),
    like: () => nota(1050, 0.05, { a: 1700, vol: 0.05 }),
    no: () => escala([262, 208], 0.1, 0.13, { forma: 'triangle', vol: 0.13 }),
  };
  const PAUSA = { choque: 0.05, soldado: 0.03, moneda: 0.07, dinero: 0.07, bloqueo: 0.1, mancha: 0.05, like: 0.06, aterriza: 0.08 };

  GP.sonido = {
    activo: true,
    /** Hay que llamarla desde un toque o una tecla. */
    activar() {
      try {
        if (!ctx) {
          const Contexto = globalThis.AudioContext || globalThis.webkitAudioContext;
          if (!Contexto) return;
          ctx = new Contexto();
          salida = ctx.createGain();
          salida.gain.value = this.activo ? 0.6 : 0;
          salida.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
          siseo = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
          const d = siseo.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
      } catch { ctx = null; }
    },
    poner(activo) {
      this.activo = activo;
      if (ctx) salida.gain.value = activo ? 0.6 : 0;
    },
    dormir(si) { if (ctx) (si ? ctx.suspend() : ctx.resume()).catch(() => {}); },
    tocar(nombre, ...x) {
      if (!ctx || ctx.state !== 'running' || !this.activo) return;
      const t = ctx.currentTime;
      if (t - (ultimo[nombre] ?? -9) < (PAUSA[nombre] || 0.02)) return;
      ultimo[nombre] = t;
      S[nombre]?.(...x);
    },
    nombres: Object.keys(S),
  };
})(globalThis.GP = globalThis.GP || {});
