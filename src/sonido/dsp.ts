// Piezas básicas de sonido: ruido, filtros y mezcla. Todo es cálculo puro, sin depender del navegador.
export const SR = 48_000;
export const DOSPI = Math.PI * 2;
export type Onda = Float32Array<ArrayBuffer>;
export interface Estereo { l: Onda; r: Onda }
export const onda = (seg: number): Onda => new Float32Array(Math.max(1, Math.ceil(seg * SR)));
export const estereo = (seg: number): Estereo => ({ l: onda(seg), r: onda(seg) });

/** Ruido repetible: la misma semilla suena siempre igual. */
export class Ruido {
  private s: number;
  constructor(sem: number) { this.s = (Math.imul(sem | 0, 0x9e3779b1) ^ 0x5bd1e995) >>> 0 || 1; for (let i = 0; i < 4; i++) this.n(); }
  /** De -1 a 1. */
  n(): number { let x = this.s; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.s = x >>> 0; return this.s / 2147483648 - 1; }
  /** De 0 a 1. */
  u(): number { return (this.n() + 1) / 2; }
  entre(a: number, b: number): number { return a + (b - a) * this.u(); }
  pico<T>(l: readonly T[]): T { return l[Math.min(l.length - 1, Math.floor(this.u() * l.length))]!; }
}

/** Filtro estable aunque su frecuencia se mueva en cada muestra. */
export class Filtro {
  private a1 = 0; private a2 = 0; private a3 = 0; private k = 1; private c1 = 0; private c2 = 0;
  constructor(private readonly tipo: 'lp' | 'hp' | 'bp', f: number, q = 0.707) { this.pon(f, q); }
  pon(f: number, q = 0.707): void {
    const g = Math.tan((Math.PI * Math.min(SR * 0.45, Math.max(15, f))) / SR); this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  p(x: number): number {
    const v3 = x - this.c2, v1 = this.a1 * this.c1 + this.a2 * v3, v2 = this.c2 + this.a2 * this.c1 + this.a3 * v3; this.c1 = 2 * v1 - this.c1; this.c2 = 2 * v2 - this.c2;
    return this.tipo === 'lp' ? v2 : this.tipo === 'bp' ? v1 * this.k : x - this.k * v1 - v2;
  }
}
/** Sierra suave, sin los chirridos de una sierra calculada a lo bruto. */
export const sierra = (fase: number, paso: number): number => {
  const t = fase - Math.floor(fase); let v = 2 * t - 1;
  if (t < paso) { const x = t / paso; v -= x + x - x * x - 1; } else if (t > 1 - paso) { const x = (t - 1) / paso; v -= x * x + x + x + 1; }
  return v;
};
/** Suma un sonido a la mezcla en el segundo `t`. `pan` va de -1 (izquierda) a 1 (derecha). */
export function poner(en: Estereo, s: Onda | Estereo, t: number, g: number, pan = 0, reverb?: Onda, envio = 0): void {
  const i0 = Math.round(t * SR), L = s instanceof Float32Array ? s : s.l, R = s instanceof Float32Array ? s : s.r, a = ((pan + 1) * Math.PI) / 4, gl = g * Math.cos(a) * 1.4142, gr = g * Math.sin(a) * 1.4142, n = en.l.length;
  for (let i = Math.max(0, -i0), j = i0 + i; i < L.length && j < n; i++, j++) { const x = L[i]!, y = R[i]!; en.l[j]! += x * gl; en.r[j]! += y * gr; if (reverb && envio) reverb[j]! += (x + y) * 0.5 * g * envio; }
}
/** Sala grande y corta: da sitio a los golpes sin emborronarlos. */
export function sala(entrada: Onda, cola = 0.78): Estereo {
  const n = entrada.length, l = new Float32Array(n), r = new Float32Array(n);
  const canal = (sal: Onda, extra: number) => {
    const C = [1687, 1801, 2053, 2251].map((d) => ({ b: new Float32Array(d + extra), i: 0, lp: 0 })), A = [347, 113].map((d) => ({ b: new Float32Array(d + extra), i: 0 })); let hp = 0;
    for (let i = 0; i < n; i++) {
      const x0 = entrada[i]!; hp += (x0 - hp) * 0.02; const x = x0 - hp; let s = 0;
      for (const c of C) { const y = c.b[c.i]!; c.lp += (y - c.lp) * 0.42; c.b[c.i] = x + c.lp * cola; if (++c.i >= c.b.length) c.i = 0; s += y; }
      for (const a of A) { const y = a.b[a.i]!, v = s + y * 0.5; a.b[a.i] = v; s = y - v * 0.5; if (++a.i >= a.b.length) a.i = 0; }
      sal[i] = s * 0.25;
    }
  };
  canal(l, 0); canal(r, 37); return { l, r };
}
/** Aclara la mezcla: quita retumbe y da presencia, para que los golpes también se oigan en un teléfono. */
export function aclarar(m: Estereo, graves = 0.42, agudos = 0.62): void {
  const a = 1 - Math.exp((-DOSPI * 120) / SR), b = 1 - Math.exp((-DOSPI * 1500) / SR), c = 1 - Math.exp((-DOSPI * 26) / SR);
  for (const s of [m.l, m.r]) { let x = 0, y = 0, z = 0; for (let i = 0; i < s.length; i++) { const v = s[i]!; x += (v - x) * a; y += (v - y) * b; const q = v - x * graves + (v - y) * agudos; z += (q - z) * c; s[i] = q - z; } }
}
/** Baja los picos sin que se note: mira un poco hacia delante. */
export function limitar(m: Estereo, techo = 0.71): void {
  const B = 64, n = m.l.length, nb = Math.ceil(n / B), g = new Float32Array(nb + 1);
  for (let b = 0; b < nb; b++) { let p = 0; for (let i = b * B, f = Math.min(n, i + B); i < f; i++) p = Math.max(p, Math.abs(m.l[i]!), Math.abs(m.r[i]!)); g[b] = p > techo ? techo / p : 1; }
  g[nb] = g[nb - 1] ?? 1; const q = g.slice(); for (let b = 0; b <= nb; b++) { let v = 1; for (let k = Math.max(0, b - 1), f = Math.min(nb, b + 5); k <= f; k++) v = Math.min(v, q[k]!); g[b] = v; }
  let s = g[0]!; for (let b = 1; b <= nb; b++) { s = Math.min(g[b]!, s + (1 - s) * 0.018); g[b] = s; }
  for (let i = 0; i < n; i++) { const b = (i / B) | 0, u = (i - b * B) / B, v = g[b]! + (g[b + 1]! - g[b]!) * u; m.l[i] = Math.max(-techo, Math.min(techo, m.l[i]! * v)); m.r[i] = Math.max(-techo, Math.min(techo, m.r[i]! * v)); }
}
