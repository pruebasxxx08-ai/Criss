// Small math / timing helpers. Everything in the video is a pure function of time t
// (seconds from the start of the excerpt), so any frame can be rendered in any order.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (a, b, x) => { const t = invLerp(a, b, x); return t * t * (3 - 2 * t); };
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInCubic = (t) => Math.pow(clamp(t), 3);
export const easeInOutCubic = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOutBack = (t, s = 1.70158) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; };
export const easeOutElastic = (t) => {
  t = clamp(t);
  if (t === 0 || t === 1) return t;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
};
export const easeInExpo = (t) => (t <= 0 ? 0 : Math.pow(2, 10 * clamp(t) - 10));
export const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t)));
export const easeInOutSine = (t) => -(Math.cos(Math.PI * clamp(t)) - 1) / 2;

// deterministic PRNG
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// smooth value noise 1D (for camera handheld)
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const a = hash1(i + seed * 101.3), b = hash1(i + 1 + seed * 101.3);
  const u = f * f * (3 - 2 * f);
  return a + (b - a) * u - 0.5;
}
export const fbm1 = (x, seed = 0) => noise1(x, seed) + 0.5 * noise1(x * 2.13, seed + 7) + 0.25 * noise1(x * 4.37, seed + 13);

// timeline helpers ------------------------------------------------------
export class Beat {
  constructor(tl) {
    this.tl = tl;
    this.beats = tl.beats;
    this.bars = tl.bars;
  }
  // time since the last beat (and that beat's index)
  last(t, list = this.beats) {
    let lo = 0, hi = list.length - 1, idx = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (list[m] <= t) { idx = m; lo = m + 1; } else hi = m - 1; }
    return idx < 0 ? { i: -1, dt: 1e9 } : { i: idx, dt: t - list[idx] };
  }
  // 1 at the beat, decaying exponentially
  pulse(t, decay = 7, list = this.beats) {
    const { dt } = this.last(t, list);
    return dt > 5 ? 0 : Math.exp(-dt * decay);
  }
  barPulse(t, decay = 4) { return this.pulse(t, decay, this.bars); }
  // continuous beat phase (0..1 between beats)
  phase(t) {
    const { i, dt } = this.last(t);
    if (i < 0 || i >= this.beats.length - 1) return 0;
    return dt / (this.beats[i + 1] - this.beats[i]);
  }
  env(t) {
    const e = this.tl.env; const f = t * this.tl.fps;
    const i = Math.floor(f); const a = e[clamp(i, 0, e.length - 1)], b = e[clamp(i + 1, 0, e.length - 1)];
    return lerp(a, b, f - i);
  }
}
