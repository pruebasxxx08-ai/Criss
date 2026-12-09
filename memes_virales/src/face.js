// Expresiones faciales del personaje (pixel-art sobre su propia skin) y lip-sync por sílabas.
import { clamp, hash1 } from './util.js';

// Letra con tiempos (inicio de cada palabra, s) y número de sílabas
export const LYRICS = [
  { c: 'O', end: 1.333, w: [[0.0, '¿Porque', 2], [0.40, 'Dios', 1], [0.73, 'mio', 2]] },
  { c: 'O', end: 3.60, w: [[1.333, 'me', 1], [1.45, 'hiciste', 3], [1.87, 'tan', 1], [2.23, 'perfecto?', 3]] },
  { c: 'O', end: 4.90, w: [[3.60, '¿Porque', 2], [3.97, 'señor', 2]] },
  { c: 'O', end: 5.50, w: [[4.90, 'no', 1], [5.07, 'me', 1], [5.17, 'diste', 2]] },
  { c: 'O', end: 7.10, w: [[5.50, 'algun', 2], [5.87, 'defecto?', 3]] },
  { c: 'Y', end: 8.40, w: [[7.10, 'Yo', 1], [7.30, 'sufro', 2], [7.70, 'tanto', 2]] },
  { c: 'Y', end: 10.20, w: [[8.40, 'Por', 1], [8.80, 'ser', 1], [9.10, 'tan', 1], [9.40, 'diferente', 4]] },
  { c: 'O', end: 12.167, w: [[10.73, 'Quiero', 2], [11.10, 'ser', 1], [11.40, 'feo', 2]] },
  { c: 'O', end: 14.50, w: [[12.167, 'como', 2], [12.60, 'toda', 2], [13.03, 'la', 1], [13.33, 'gente', 2]] },
  { c: 'Y', end: 15.67, w: [[14.53, 'Soy', 1], [14.73, 'tan', 1], [15.00, 'hermoso', 3]] },
  { c: 'Y', end: 16.37, w: [[15.67, 'ya', 1], [15.80, 'lo', 1], [15.93, 'ven', 1]] },
  { c: 'O', end: 17.47, w: [[16.37, 'Soy', 1], [16.63, 'tan', 1], [16.87, 'precioso', 3]] },
  { c: 'O', end: 18.17, w: [[17.47, 'yo', 1], [17.50, 'lo', 1], [17.73, 'se', 1]] },
  { c: 'Y', end: 19.27, w: [[18.17, 'Soy', 1], [18.40, 'primoroso', 4]] },
  { c: 'O', end: 19.57, w: [[19.27, 'Bello', 2]] },
  { c: 'Y', end: 20.10, w: [[19.57, 'Lindo', 2]] },
  { c: 'O', end: 21.90, w: [[20.10, 'Soy', 1], [20.37, 'gracioso', 3]] },
  { c: 'Y', end: 22.77, w: [[21.90, 'Soy', 1], [22.10, 'exquisito', 4]] },
  { c: 'Y', end: 23.63, w: [[22.77, 'yo', 1], [23.00, 'lo', 1], [23.20, 'se', 1]] },
  { c: 'O', end: 24.77, w: [[23.63, 'Soy', 1], [23.77, 'tan', 1], [24.07, 'bonito', 3]] },
  { c: 'O', end: 25.50, w: [[24.77, 'miren', 2], [25.03, 'bien', 1]] },
  { c: 'Y', end: 26.67, w: [[25.50, 'Y', 1], [25.77, 'soy', 1], [26.05, 'muy', 1], [26.25, 'fino', 2]] },
  { c: 'O', end: 28.05, w: [[26.67, 'Soy', 1], [26.87, 'gordolfo', 3], [27.57, 'gelatino', 4]] },
];

const WORDS = [];
LYRICS.forEach((L, li) => L.w.forEach((w, wi) => {
  const next = wi + 1 < L.w.length ? L.w[wi + 1][0] : (li + 1 < LYRICS.length ? LYRICS[li + 1].w[0][0] : L.end);
  WORDS.push({ t: w[0], text: w[1], syl: w[2], next: Math.min(next, L.end + 0.05) });
}));

// ---- Letra cargada desde el proyecto (meme.json): sílabas con inicio/fin, notas sostenidas ----
// Cada palabra: [inicio, texto, sílabas=1, fin_sostenido?, [inicios de cada sílaba]?]
let SYL = null;
export function setLyricsFromConfig(letra) {
  const words = [];
  letra.forEach(L => L.palabras.forEach(w => words.push(w)));
  words.sort((a, b) => a[0] - b[0]);
  SYL = [];
  words.forEach((w, i) => {
    const t = w[0], n = w[2] || 1;
    const next = i + 1 < words.length ? words[i + 1][0] : t + 2;
    const end = w[3] != null ? w[3] : Math.min(next - 0.04, t + 0.2 * n + 0.14);
    const starts = w[4] || Array.from({ length: n }, (_, k) => t + (end - t) * k / n);
    starts.forEach((s, k) => {
      const e = k + 1 < starts.length ? starts[k + 1] - 0.03 : end;
      SYL.push({ s, e, amp: 0.78 + 0.22 * hash1(i * 7.1 + k * 3.3) });
    });
  });
}

function mouthOpenSyl(t) {
  for (let i = SYL.length - 1; i >= 0; i--) {
    const q = SYL[i];
    if (t < q.s) continue;
    if (t > q.e) return 0;
    const d = q.e - q.s, u = t - q.s;
    const att = Math.min(0.07, d / 3), rel = Math.min(0.09, d / 3);
    let o = Math.min(1, u / att) * (1 - clamp((u - (d - rel)) / rel));
    if (d > 0.6) o *= 0.86 + 0.14 * Math.sin(u * Math.PI * 2 * 5.5); // vibrato en notas largas
    return clamp(o * q.amp);
  }
  return 0;
}

// Apertura de boca 0..1 en el tiempo t
export function mouthOpen(t) {
  if (SYL) return mouthOpenSyl(t);
  for (let i = WORDS.length - 1; i >= 0; i--) {
    const w = WORDS[i];
    if (t >= w.t) {
      const D = Math.min(w.next - w.t, 0.22 * w.syl + 0.35, 0.95);
      const u = (t - w.t) / D;
      if (u >= 1) return 0;
      const k = Math.min(w.syl - 1, Math.floor(u * w.syl));
      const p = u * w.syl - k;
      const amp = 0.7 + 0.3 * hash1(i * 7.1 + k * 3.3);
      // en la última sílaba se sostiene la vocal un poco
      const shape = k === w.syl - 1 ? Math.min(1, Math.sin(Math.PI * Math.min(p * 1.6, 1)) + (p > 0.3 && p < 0.8 ? 0.3 : 0)) : Math.sin(Math.PI * p);
      return clamp(Math.pow(Math.max(shape, 0), 0.7) * amp);
    }
  }
  return 0;
}

// --- Cara del protagonista ---
// Ojos (capa exterior): (42,9),(42,10) y (45,9),(45,10). Boca (capa base): filas y=14..15, x=10..13.
export class HeroFace {
  constructor(char, emCanvas) {
    this.char = char;
    this.ctx = char.skinCanvas.getContext('2d', { willReadFrequently: true });
    this.orig = this.ctx.getImageData(0, 0, 64, 64);
    this.img = this.ctx.getImageData(0, 0, 64, 64);
    this.em = emCanvas; this.emCtx = emCanvas.getContext('2d');
    this.key = '';
  }
  px(x, y, r, g, b, a = 255) { const i = (y * 64 + x) * 4; const d = this.img.data; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a; }
  set({ eyes = 'open', mouth = 0, tears = 0, t = 0, eyeGlow = 0, crossGlow = 0, eyeColor = [255, 240, 200], crossColor = [255, 210, 120], blood = 0 } = {}) {
    const m = typeof mouth === 'number' ? (mouth < 0.22 ? 'closed' : mouth < 0.55 ? 'small' : 'open') : mouth;
    const tearPhase = tears > 0 ? Math.floor(t * 12) % 4 : 0;
    const key = [eyes, m, tears > 0 ? 1 : 0, tearPhase, eyeGlow.toFixed(2), crossGlow.toFixed(2), blood > 0 ? 1 : 0].join('|');
    if (key === this.key) return;
    this.key = key;
    this.img.data.set(this.orig.data);
    const G = (v) => [v, v, v];
    // ---- ojos ----
    const bright = 150, mid = 95;
    const eye = (cx, mode) => {
      if (mode === 'open') return;
      if (mode === 'closed' || mode === 'blink') {
        this.px(cx, 9, 34, 34, 34); this.px(cx, 10, 34, 34, 34);
        this.px(cx - 1, 10, ...G(mid)); this.px(cx, 10, ...G(mid + 15)); this.px(cx + 1, 10, ...G(mid));
      } else if (mode === 'happy') {
        this.px(cx, 9, ...G(bright)); this.px(cx, 10, 30, 30, 30);
        this.px(cx - 1, 10, ...G(bright - 20)); this.px(cx + 1, 10, ...G(bright - 20));
        this.px(cx - 1, 9, 30, 30, 30); this.px(cx + 1, 9, 30, 30, 30);
      } else if (mode === 'sad') {
        this.px(cx, 9, ...G(bright)); this.px(cx, 10, ...G(bright));
        this.px(cx + (cx < 44 ? -1 : 1), 9, ...G(70));
      } else if (mode === 'wide') {
        this.px(cx, 9, ...G(200)); this.px(cx, 10, ...G(200));
      } else if (mode === 'smug') {
        // párpado medio: arriba oscuro, abajo claro con línea
        this.px(cx, 9, 40, 40, 40); this.px(cx, 10, ...G(bright));
        this.px(cx - 1, 9, ...G(mid)); this.px(cx + 1, 9, ...G(mid));
      }
    };
    const [eL, eR] = eyes === 'wink' ? ['happy', 'open'] : [eyes, eyes];
    eye(42, eL); eye(45, eR);
    // ---- lágrimas (capa exterior, debajo de los ojos) ----
    if (tears > 0) {
      for (const cx of [42, 45]) {
        for (let y = 11; y <= 15; y++) {
          const k = ((y - 11 + 4 - tearPhase) % 4);
          const b = k === 0 ? [140, 210, 255] : k === 1 ? [80, 160, 240] : [45, 115, 215];
          this.px(cx, y, ...b, 255);
        }
      }
    }
    // ---- boca (capa base) ----
    const teeth = [118, 116, 112], inner = [78, 16, 24], dark = [32, 8, 11];
    if (m === 'small') { this.px(11, 14, ...dark); this.px(12, 14, ...dark); this.px(11, 15, ...inner); this.px(12, 15, ...inner); }
    else if (m === 'open') {
      for (let x = 10; x <= 13; x++) this.px(x, 14, ...teeth);
      this.px(10, 15, ...dark); this.px(11, 15, ...inner); this.px(12, 15, ...inner); this.px(13, 15, ...dark);
    } else if (m === 'smile') { this.px(10, 14, ...G(80)); this.px(13, 14, ...G(80)); this.px(11, 15, ...G(80)); this.px(12, 15, ...G(80)); }
    else if (m === 'grin') { for (let x = 10; x <= 13; x++) this.px(x, 14, ...teeth); this.px(10, 13, ...G(110)); this.px(13, 13, ...G(110)); }
    else if (m === 'tongue') { for (let x = 10; x <= 13; x++) this.px(x, 14, ...teeth); this.px(11, 15, 220, 90, 110); this.px(12, 15, 240, 110, 130); }
    if (blood > 0) { this.px(13, 15, 150, 10, 15); this.px(13, 14, 120, 8, 12); }
    this.ctx.putImageData(this.img, 0, 0);
    this.char.updateTexture();
    // ---- mapa emisivo: ojos y cruz ----
    const e = this.emCtx;
    e.clearRect(0, 0, 64, 64); e.fillStyle = '#000'; e.fillRect(0, 0, 64, 64);
    const maxG = Math.max(eyeGlow, crossGlow, 0.0001);
    if (eyeGlow > 0) {
      const k = eyeGlow / maxG;
      e.fillStyle = `rgb(${eyeColor[0] * k | 0},${eyeColor[1] * k | 0},${eyeColor[2] * k | 0})`;
      if (eL !== 'closed' && eL !== 'blink') { e.fillRect(42, 9, 1, 2); }
      if (eR !== 'closed' && eR !== 'blink') { e.fillRect(45, 9, 1, 2); }
      if (eL === 'happy') { e.fillRect(41, 10, 1, 1); e.fillRect(43, 10, 1, 1); }
      if (eR === 'happy') { e.fillRect(44, 10, 1, 1); e.fillRect(46, 10, 1, 1); }
    }
    if (crossGlow > 0) {
      const k = crossGlow / maxG;
      // la cruz del pecho: píxeles claros de la cara frontal del cuerpo
      const d = this.orig.data;
      for (let y = 20; y < 32; y++) for (let x = 20; x < 28; x++) {
        const i = (y * 64 + x) * 4; const v = d[i];
        if (v > 40) { const a = Math.min(1, (v - 40) / 70) * k; e.fillStyle = `rgb(${crossColor[0] * a | 0},${crossColor[1] * a | 0},${crossColor[2] * a | 0})`; e.fillRect(x, y, 1, 1); }
      }
    }
    if (this.char.emissiveTex) this.char.emissiveTex.needsUpdate = true;
    this.char.setEmissive(0xffffff, maxG > 0.001 ? maxG : 0);
  }
}

// Parpadeo automático determinista
export function autoBlink(t, seed = 0) {
  const period = 2.6 + hash1(seed) * 1.5;
  const ph = (t + hash1(seed + 3) * period) % period;
  return ph < 0.09;
}
