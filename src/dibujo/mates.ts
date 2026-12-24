// Utilidades matemáticas puras. Todo el motor es determinista: mismo proyecto + mismo
// número de fotograma = mismo dibujo, siempre. Por eso no se usa Math.random en ningún sitio.

export type V3 = [number, number, number];
export type Q4 = [number, number, number, number]; // x, y, z, w

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const invLerp = (a: number, b: number, x: number) => clamp((x - a) / (b - a || 1e-9));
export const remap = (x: number, a: number, b: number, c: number, d: number) => lerp(c, d, invLerp(a, b, x));
export const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const smoothstep = (a: number, b: number, x: number) => smooth(invLerp(a, b, x));
export const mod = (a: number, n: number) => ((a % n) + n) % n;

// ---------- azar con semilla ----------

export function hash32(n: number): number {
  n = Math.imul((n ^ (n >>> 16)) >>> 0, 0x45d9f3b);
  n = Math.imul((n ^ (n >>> 16)) >>> 0, 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
}
/** Número pseudoaleatorio estable en [0,1) a partir de hasta 4 enteros. */
export function rnd(a: number, b = 0, c = 0, d = 0): number {
  let h = hash32((a | 0) + 0x9e3779b9);
  h = hash32(h ^ ((b | 0) + 0x85ebca6b));
  h = hash32(h ^ ((c | 0) + 0xc2b2ae35));
  h = hash32(h ^ ((d | 0) + 0x27d4eb2f));
  return h / 4294967296;
}
export const rnds = (a: number, b = 0, c = 0, d = 0) => rnd(a, b, c, d) * 2 - 1;

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export class Rng {
  private s: number;
  constructor(seed: number) { this.s = hash32(seed | 0) || 1; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  chance(p: number) { return this.next() < p; }
  pick<T>(arr: readonly T[]): T { return arr[Math.min(arr.length - 1, Math.floor(this.next() * arr.length))]!; }
  weighted<T>(items: readonly (readonly [T, number])[]): T {
    let sum = 0;
    for (const [, w] of items) sum += Math.max(0, w);
    let r = this.next() * sum;
    for (const [v, w] of items) { r -= Math.max(0, w); if (r <= 0) return v; }
    return items[items.length - 1]![0];
  }
  fork(tag: number) { return new Rng(hash32((this.s ^ Math.imul(tag, 0x9e3779b1)) | 0)); }
}

// ---------- ruido ----------

const n3 = (x: number, y: number, z: number, s: number) => rnd(x, y, z, s) * 2 - 1;

/** Ruido de valor 1D suave en [-1,1]. */
export function noise1(x: number, seed = 0): number {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(rnds(i, seed), rnds(i + 1, seed), u);
}
export function noise3(x: number, y: number, z: number, seed = 0): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const u = smooth(x - i), v = smooth(y - j), w = smooth(z - k);
  const c = (a: number, b: number, d: number) => n3(i + a, j + b, k + d, seed);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

// ---------- vectores ----------

export const v3 = (x = 0, y = 0, z = 0): V3 => [x, y, z];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const mad = (a: V3, b: V3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => { const l = len(a) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ---------- cuaterniones ----------

export const qid = (): Q4 => [0, 0, 0, 1];
export const qmul = (a: Q4, b: Q4): Q4 => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const qconj = (q: Q4): Q4 => [-q[0], -q[1], -q[2], q[3]];
export const qnorm = (q: Q4): Q4 => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export function qrot(q: Q4, v: V3): V3 {
  const [x, y, z, w] = q, [vx, vy, vz] = v;
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  return [vx + w * tx + y * tz - z * ty, vy + w * ty + z * tx - x * tz, vz + w * tz + x * ty - y * tx];
}
export function qaxis(axis: V3, ang: number): Q4 {
  const a = norm(axis), s = Math.sin(ang / 2);
  return [a[0] * s, a[1] * s, a[2] * s, Math.cos(ang / 2)];
}
/** Guiñada (Y), cabeceo (X) y alabeo (Z) en grados, aplicados en ese orden. */
export function qeuler(yaw: number, pitch: number, roll: number): Q4 {
  return qmul(qmul(qaxis([0, 1, 0], yaw * DEG), qaxis([1, 0, 0], pitch * DEG)), qaxis([0, 0, 1], roll * DEG));
}
export function qslerp(a: Q4, b: Q4, t: number): Q4 {
  let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  let bx = b[0], by = b[1], bz = b[2], bw = b[3];
  if (c < 0) { c = -c; bx = -bx; by = -by; bz = -bz; bw = -bw; }
  let s0 = 1 - t, s1 = t;
  if (c < 0.9995) {
    const th = Math.acos(clamp(c, -1, 1)), si = Math.sin(th);
    s0 = Math.sin((1 - t) * th) / si; s1 = Math.sin(t * th) / si;
  }
  return qnorm([a[0] * s0 + bx * s1, a[1] * s0 + by * s1, a[2] * s0 + bz * s1, a[3] * s0 + bw * s1]);
}
/** Rotación mínima que lleva la dirección unitaria a hasta b. */
export function qbetween(a: V3, b: V3): Q4 {
  const d = dot(a, b);
  if (d < -0.99999) {
    const ax = Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]);
    return qaxis(ax, Math.PI);
  }
  const c = cross(a, b);
  return qnorm([c[0], c[1], c[2], 1 + d]);
}
/** Cuaternión desde una base ortonormal (columnas x, y, z). */
export function qbasis(x: V3, y: V3, z: V3): Q4 {
  const m00 = x[0], m10 = x[1], m20 = x[2], m01 = y[0], m11 = y[1], m21 = y[2], m02 = z[0], m12 = z[1], m22 = z[2];
  const tr = m00 + m11 + m22;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; return qnorm([(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]); }
  if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; return qnorm([s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]); }
  if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; return qnorm([(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]); }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2; return qnorm([(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s]);
}
/** Base ortonormal a partir de una dirección principal y una pista secundaria. */
export function frame(dir: V3, hint: V3): [V3, V3, V3] {
  const x = norm(dir);
  let y = sub(hint, mul(x, dot(hint, x)));
  if (len(y) < 1e-4) y = Math.abs(x[1]) < 0.9 ? sub([0, 1, 0], mul(x, x[1])) : sub([0, 0, 1], mul(x, x[2]));
  y = norm(y);
  return [x, y, cross(x, y)];
}

// ---------- curvas de tiempo ----------

export type Ease = (t: number) => number;
export const ease = {
  lin: (t: number) => t,
  in: (t: number) => t * t,
  in3: (t: number) => t * t * t,
  out: (t: number) => 1 - (1 - t) * (1 - t),
  out3: (t: number) => 1 - (1 - t) ** 3,
  out5: (t: number) => 1 - (1 - t) ** 5,
  io: (t: number) => smooth(t),
  io3: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  /** Se pasa de largo y vuelve: remate de golpes. */
  back: (t: number) => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
  /** Toma impulso hacia atrás antes de salir. */
  anticip: (t: number) => { const c = 1.6; return (c + 1) * t ** 3 - c * t ** 2; },
  /** Casi todo el recorrido en el primer tercio: golpe seco. */
  snap: (t: number) => 1 - (1 - t) ** 4,
  hold: (_t: number) => 0,
} satisfies Record<string, Ease>;
export type EaseName = keyof typeof ease;

// ---------- color ----------

export type RGB = V3;
export function hex(h: string): RGB {
  let s = h.replace('#', '');
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  const n = parseInt(s, 16);
  if (!Number.isFinite(n) || s.length !== 6) return [1, 0, 1];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
export const toHex = (c: RGB) => '#' + c.map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
export function rgb2hsl([r, g, b]: RGB): V3 {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d < 1e-6) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) / 6 : mx === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6;
  return [h, s, l];
}
export function hsl2rgb([h, s, l]: V3): RGB {
  h = mod(h, 1);
  if (s <= 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t: number) => { t = mod(t, 1); return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}
export const luma = (c: RGB) => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
/** Color de sombra al estilo cel: más oscuro, algo más saturado y girado hacia los fríos. */
export function shade(c: RGB, amount = 1): RGB {
  const [h, s, l] = rgb2hsl(c);
  // Los cálidos giran hacia el rojo/magenta y los fríos hacia el violeta.
  const target = h > 0.08 && h < 0.42 ? h - 0.045 : h >= 0.42 && h < 0.72 ? h + 0.035 : h - 0.025;
  const sat = clamp(s * (s < 0.12 ? 1.6 : 1.12) + (s < 0.12 ? 0.04 : 0.02));
  const hue = s < 0.06 ? 0.68 : target;
  return hsl2rgb([lerp(h, hue, amount), lerp(s, sat, amount), l * lerp(1, 0.64, amount)]);
}
export function tint(c: RGB, amount = 1): RGB {
  const [h, s, l] = rgb2hsl(c);
  return hsl2rgb([h, clamp(s * lerp(1, 0.9, amount)), clamp(l + (1 - l) * 0.38 * amount)]);
}
