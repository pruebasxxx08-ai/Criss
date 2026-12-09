// Utilidades matemáticas, easing, keyframes y ruido determinista.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a));
export const smoothstep = (a, b, x) => { const t = invLerp(a, b, x); return t * t * (3 - 2 * t); };
export const smootherstep = (a, b, x) => { const t = invLerp(a, b, x); return t * t * t * (t * (t * 6 - 15) + 10); };
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;

export const Ease = {
  linear: t => t,
  hold: t => 0,
  step: t => (t >= 1 ? 1 : 0),
  inQuad: t => t * t,
  outQuad: t => 1 - (1 - t) * (1 - t),
  inOutQuad: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inQuart: t => t * t * t * t,
  outQuart: t => 1 - Math.pow(1 - t, 4),
  inOutQuart: t => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  inQuint: t => t * t * t * t * t,
  outQuint: t => 1 - Math.pow(1 - t, 5),
  inOutQuint: t => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2),
  inSine: t => 1 - Math.cos((t * Math.PI) / 2),
  outSine: t => Math.sin((t * Math.PI) / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  inExpo: t => (t === 0 ? 0 : Math.pow(2, 10 * t - 10)),
  outExpo: t => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutExpo: t => (t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2),
  inBack: t => { const c1 = 1.70158, c3 = c1 + 1; return c3 * t * t * t - c1 * t * t; },
  outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outBackSoft: t => { const c1 = 0.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outBackBig: t => { const c1 = 2.6, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  inOutBack: t => {
    const c1 = 1.70158, c2 = c1 * 1.525;
    return t < 0.5 ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2 : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;
  },
  outElastic: t => {
    const c4 = (2 * Math.PI) / 3;
    return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },
  outElasticSoft: t => {
    const c4 = (2 * Math.PI) / 2.2;
    return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -8 * t) * Math.sin((t * 7 - 0.75) * c4) + 1;
  },
  outBounce: t => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
};

function easeFn(e) {
  if (!e) return Ease.inOutCubic;
  if (typeof e === 'function') return e;
  return Ease[e] || Ease.inOutCubic;
}

function lerpVal(a, b, t) {
  if (typeof a === 'number') return a + (b - a) * t;
  const out = new Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = a[i] + (b[i] - a[i]) * t;
  return out;
}

// Pista de keyframes: keys = [[t, valor, ease], ...]. El ease de una key se aplica
// al tramo que va desde esa key hasta la siguiente.
export function track(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (t >= last[0]) return last[1];
  for (let i = 0; i < keys.length - 1; i++) {
    const k0 = keys[i], k1 = keys[i + 1];
    if (t >= k0[0] && t < k1[0]) {
      const u = (t - k0[0]) / (k1[0] - k0[0]);
      return lerpVal(k0[1], k1[1], easeFn(k0[2])(u));
    }
  }
  return last[1];
}

// Pista con interpolación Catmull-Rom (suave, pasa por todos los puntos)
export function spline(keys, t) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (i < n - 2 && t >= keys[i + 1][0]) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  const u = (t - k1[0]) / (k2[0] - k1[0]);
  const cr = (p0, p1, p2, p3) => {
    const u2 = u * u, u3 = u2 * u;
    return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
  };
  if (typeof k1[1] === 'number') return cr(k0[1], k1[1], k2[1], k3[1]);
  return k1[1].map((_, j) => cr(k0[1][j], k1[1][j], k2[1][j], k3[1][j]));
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash1(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}
export function hash2(a, b) { return hash1(a * 57.13 + b * 113.71); }

// Ruido de valor 1D suave en [-1, 1]
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash1(i + seed * 1013.7) * 2 - 1;
  const b = hash1(i + 1 + seed * 1013.7) * 2 - 1;
  return a + (b - a) * u;
}
export function fbm1(x, seed = 0, oct = 3) {
  let s = 0, amp = 0.5, f = 1, norm = 0;
  for (let o = 0; o < oct; o++) { s += amp * noise1(x * f, seed + o * 17.3); norm += amp; amp *= 0.5; f *= 2.03; }
  return s / norm;
}

// Movimiento de cámara en mano (shake) determinista
export function shake(t, amp, freq = 1, seed = 0) {
  return [fbm1(t * freq * 6.1, seed + 1) * amp, fbm1(t * freq * 5.3, seed + 2) * amp, fbm1(t * freq * 4.7, seed + 3) * amp];
}

// Impulso decreciente (para golpes de cámara): 0 antes de t0, pico en t0, decae
export function impulse(t, t0, decay = 8, freq = 30) {
  if (t < t0) return 0;
  const d = t - t0;
  return Math.exp(-d * decay) * Math.cos(d * freq);
}

// Rebote de squash&stretch tipo resorte amortiguado (0 en reposo)
export function spring(t, t0, freq = 12, damp = 6) {
  if (t < t0) return 0;
  const d = t - t0;
  return Math.exp(-d * damp) * Math.sin(d * freq);
}

export const pulse = (t, t0, t1) => (t >= t0 && t < t1 ? 1 : 0);
export const window01 = (t, a, b, fadeIn = 0.1, fadeOut = 0.1) =>
  smoothstep(a, a + fadeIn, t) * (1 - smoothstep(b - fadeOut, b, t));
