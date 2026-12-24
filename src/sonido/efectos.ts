// Los quince efectos de la fábrica. Cada uno se calcula aquí: no hay grabaciones de nadie.
import type { Sonido } from '../nucleo/tipos';
import { type Estereo, type Onda, DOSPI, Filtro, Ruido, SR, estereo, onda, sierra } from './dsp';

const e = Math.exp, T = Math.tanh, sen = (f: number) => Math.sin(DOSPI * f);
const subida = (t: number, a: number) => (t < a ? t / a : 1), bajada = (t: number, dur: number, b: number) => (t > dur - b ? Math.max(0, (dur - t) / b) : 1);

function golpe(r: Ruido): Onda {
  const D = 0.32, o = onda(D), a = new Filtro('bp', r.entre(1500, 2300), 0.8), b = new Filtro('hp', 3800), c = new Filtro('bp', r.entre(420, 620), 0.9), k = r.entre(0.9, 1.15); let f = 0, m = 0;
  for (let i = 0; i < o.length; i++) { const t = i / SR, n = r.n(); f += ((78 + 200 * e(-t * 30)) * k) / SR; m += ((190 + 420 * e(-t * 38)) * k) / SR; o[i] = T(1.9 * (sen(f) * e(-t * 21) * 0.75 + sen(m) * e(-t * 30) * 0.6 + c.p(n) * e(-t * 32) * 2.4 + a.p(n) * e(-t * 42) * 3.2 + b.p(n) * e(-t * 120) * 0.9)) * 0.8 * bajada(t, D, 0.05); }
  return o;
}
function golpeFuerte(r: Ruido): Onda {
  const D = 1.05, o = onda(D), a = new Filtro('bp', r.entre(1900, 2700), 0.7), b = new Filtro('lp', 900), c = new Filtro('bp', 300, 0.7), h = new Filtro('hp', 38); let f = 0, m = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, n = r.n(); if (i % 32 === 0) { b.pon(420 + 3400 * e(-t * 15)); c.pon(210 + 420 * e(-t * 9), 0.7); } f += (54 + 150 * e(-t * 17)) / SR; m += (132 + 520 * e(-t * 26)) / SR;
    const v = sen(f) * e(-t * 6.4) * 0.72 + sen(m) * e(-t * 13) * 0.62 + b.p(n) * e(-t * 11) * 1.5 + a.p(n) * e(-t * 27) * 3.6 + c.p(n) * e(-t * 5) * 1.5 + (i < 70 ? n * 1.1 : 0); o[i] = h.p(T(2.1 * v)) * 0.92 * bajada(t, D, 0.12);
  }
  return o;
}
function explosion(r: Ruido): Estereo {
  const D = 2.9, s = estereo(D), F = [new Filtro('lp', 3000), new Filtro('lp', 3000)], G = [new Filtro('bp', 1500, 1.2), new Filtro('bp', 2100, 1.2)]; let f = 0, ch = 0;
  for (let i = 0; i < s.l.length; i++) {
    const t = i / SR; if (i % 64 === 0) { const q = 260 + 6200 * e(-t * 2.4); F[0]!.pon(q); F[1]!.pon(q * 1.08); } f += (41 + 74 * e(-t * 5)) / SR; const sub = sen(f) * e(-t * 1.9) * 0.62, am = subida(t, 0.004) * e(-t * 1.55);
    if (r.u() < 0.0016 * e(-t * 1.3)) ch = 1; ch *= 0.9965; const fin = bajada(t, D, 0.5);
    s.l[i] = T(2 * (sub + F[0]!.p(r.n()) * am * 2.7 + G[0]!.p(r.n()) * ch * 1.5)) * 0.92 * fin; s.r[i] = T(2 * (sub + F[1]!.p(r.n()) * am * 2.7 + G[1]!.p(r.n()) * ch * 1.5)) * 0.92 * fin;
  }
  return s;
}
function espada(r: Ruido): Onda {
  const D = 0.62, o = onda(D), a = new Filtro('bp', 1200, 2.1), top = r.entre(4600, 6200), ps = [2410, 3630, 5170, 7320].map((x) => x * r.entre(0.97, 1.03));
  for (let i = 0; i < o.length; i++) { const t = i / SR, u = Math.min(1, t / 0.25); if (i % 24 === 0) a.pon(900 + top * Math.sin(Math.PI * Math.min(1, u * 0.86)) ** 1.3, 2.1); let v = a.p(r.n()) * Math.sin(Math.PI * u) ** 1.4 * 2.6; if (t > 0.13) { const q = t - 0.13; for (let k = 0; k < 4; k++) v += sen(ps[k]! * t) * e(-q * (7 + k * 3)) * 0.055 * subida(q, 0.01); } o[i] = T(v) * 0.8 * bajada(t, D, 0.08); }
  return o;
}
function choqueMetal(r: Ruido): Onda {
  const D = 1.2, o = onda(D), b = r.entre(980, 1300), ps = [1, 1.47, 2.09, 2.56, 3.39, 4.18, 5.43].map((x) => x * b * r.entre(0.99, 1.01)), h = new Filtro('hp', 3000);
  for (let i = 0; i < o.length; i++) { const t = i / SR; let v = h.p(r.n()) * e(-t * 75) * 1.1; for (let k = 0; k < ps.length; k++) v += sen(ps[k]! * t + k * 0.13) * e(-t * (4.5 + k * 2.4)) * (0.3 / (1 + k * 0.35)); v += sen(95 * t) * e(-t * 24) * 0.6; o[i] = T(1.5 * v) * 0.72 * bajada(t, D, 0.15); }
  return o;
}
function zumbido(r: Ruido, D: number): Estereo {
  const s = estereo(D), fs = [91, 92.4, 184.6, 274.1], fa = fs.map(() => r.u()), F = [new Filtro('lp', 620, 1.4), new Filtro('lp', 620, 1.4)], N = new Filtro('bp', 1900, 1.6);
  for (let i = 0; i < s.l.length; i++) { const t = i / SR; if (i % 64 === 0) { const q = 520 + 320 * sen(t * 0.9); F[0]!.pon(q, 1.5); F[1]!.pon(q * 1.12, 1.5); } let v = 0; for (let k = 0; k < 4; k++) { fa[k]! += fs[k]! / SR; v += sierra(fa[k]!, fs[k]! / SR) * (k < 2 ? 0.42 : 0.18); } const am = (0.72 + 0.28 * sen(t * 14)) * subida(t, 0.16) * bajada(t, D, Math.min(0.4, D * 0.4)), n = N.p(r.n()) * 0.35; s.l[i] = (F[0]!.p(v) + n) * am * 0.75; s.r[i] = (F[1]!.p(v) - n) * am * 0.75; }
  return s;
}
/** Sube sin parar y se corta justo en el golpe. */
function carga(r: Ruido, D: number): Estereo {
  const s = estereo(D), F = [new Filtro('bp', 400, 1.1), new Filtro('bp', 400, 1.1)], L = new Filtro('lp', 700); let f1 = 0, f2 = 0.3, f3 = 0.6, tr = 0;
  for (let i = 0; i < s.l.length; i++) { const t = i / SR, u = t / D; if (i % 64 === 0) { const q = 260 * 22 ** u; F[0]!.pon(q, 1.2); F[1]!.pon(q * 1.17, 1.2); L.pon(300 + 3600 * u * u); } const f = 52 * 4.4 ** u; f1 += f / SR; f2 += (f * 1.008) / SR; f3 += (f * 1.503) / SR; tr += (5 + 22 * u) / SR; const am = (0.14 + 0.86 * u ** 1.7) * subida(t, 0.06) * bajada(t, D, 0.03), v = L.p(sierra(f1, f / SR) * 0.4 + sierra(f2, f / SR) * 0.4 + sierra(f3, f / SR) * 0.25), g = 0.75 + 0.25 * sen(tr); s.l[i] = T(1.3 * (v + F[0]!.p(r.n()) * 0.95) * am * g) * 0.8; s.r[i] = T(1.3 * (v + F[1]!.p(r.n()) * 0.95) * am * g) * 0.8; }
  return s;
}
function rayo(r: Ruido): Estereo {
  const D = 1.7, s = estereo(D), H = [new Filtro('hp', 1700), new Filtro('hp', 2100)], B = new Filtro('lp', 170); let gate = 1, queda = 0, f = 0;
  for (let i = 0; i < s.l.length; i++) { const t = i / SR; if (queda-- <= 0) { gate = r.u() < 0.55 ? r.u() ** 0.6 : 0.03; queda = Math.floor(SR * r.entre(0.0008, 0.0075)); } f += (170 + 3300 * e(-t * 24)) / SR; const am = e(-t * 3.6), z = sen(f) * e(-t * 16) * 0.55, tr = B.p(r.n()) * e(-t * 1.9) * subida(t, 0.03) * 3.4, fin = bajada(t, D, 0.4); s.l[i] = T(1.8 * (H[0]!.p(r.n()) * gate * am * 0.85 + z + tr)) * 0.8 * fin; s.r[i] = T(1.8 * (H[1]!.p(r.n()) * gate * am * 0.85 + z + tr)) * 0.8 * fin; }
  return s;
}
function viento(r: Ruido, D: number): Estereo {
  const s = estereo(D), F = [new Filtro('bp', 420, 0.8), new Filtro('bp', 520, 0.8)], a = r.u(), b = r.u(); let p1 = 0, p2 = 0;
  for (let i = 0; i < s.l.length; i++) { const t = i / SR; if (i % 128 === 0) { F[0]!.pon(430 + 260 * sen(t * 0.31 + a) + 120 * sen(t * 0.83 + b), 0.9); F[1]!.pon(480 + 260 * sen(t * 0.27 + b) + 120 * sen(t * 0.71 + a), 0.9); } p1 += (r.n() - p1) * 0.35; p2 += (r.n() - p2) * 0.35; const am = (0.62 + 0.38 * sen(t * 0.42 + a)) * subida(t, Math.min(0.3, D / 3)) * bajada(t, D, Math.min(0.45, D / 3)); s.l[i] = F[0]!.p(p1) * am * 2.2; s.r[i] = F[1]!.p(p2) * am * 2.2; }
  return s;
}
function pasos(r: Ruido, D: number): Onda {
  const o = onda(D); let k = 0;
  for (let t0 = 0.02; t0 < D - 0.08; t0 += 0.142 * r.entre(0.95, 1.05), k++) { const n = new Filtro('bp', r.entre(520, 900), 0.8), g = k % 2 ? 0.75 : 1, i0 = Math.round(t0 * SR); let f = 0; for (let i = 0; i < SR * 0.11 && i0 + i < o.length; i++) { const t = i / SR; f += (52 + 70 * e(-t * 45)) / SR; o[i0 + i]! += T(1.6 * (sen(f) * e(-t * 34) + n.p(r.n()) * e(-t * 60) * 1.1)) * g * 0.6; } }
  return o;
}
function derrumbe(r: Ruido): Estereo {
  const D = 2.4, s = estereo(D), B = new Filtro('lp', 190);
  for (let i = 0; i < s.l.length; i++) { const t = i / SR, v = B.p(r.n()) * e(-t * 1.7) * subida(t, 0.02) * 2.4 * bajada(t, D, 0.4); s.l[i] = v; s.r[i] = v; }
  for (let k = 0; k < 74; k++) { const t0 = 1.9 * r.u() ** 1.8, d = r.entre(0.02, 0.1), F = new Filtro('bp', r.entre(170, 1100), 1.3), g = r.entre(0.35, 1.2) * (1 - t0 / 2.3), p = r.u(), i0 = Math.round(t0 * SR); for (let i = 0; i < d * SR * 2 && i0 + i < s.l.length; i++) { const v = F.p(r.n()) * e((-i / SR / d) * 3.2) * g; s.l[i0 + i]! += v * (1 - p); s.r[i0 + i]! += v * p; } }
  for (let i = 0; i < s.l.length; i++) { s.l[i] = T(1.5 * s.l[i]!) * 0.8; s.r[i] = T(1.5 * s.r[i]!) * 0.8; } return s;
}
function latido(_: Ruido, D: number): Onda {
  const o = onda(D); for (let t0 = 0.05; t0 < D - 0.1; t0 += 0.7) for (const [q, f0, g] of [[0, 57, 1], [0.17, 47, 0.75]] as const) { const i0 = Math.round((t0 + q) * SR); let f = 0; for (let i = 0; i < SR * 0.2 && i0 + i < o.length; i++) { const t = i / SR; f += (f0 + 40 * e(-t * 40)) / SR; o[i0 + i]! += T(1.8 * sen(f) * e(-t * 17)) * subida(t, 0.004) * g * 0.95; } } return o;
}
function disparo(r: Ruido, D: number): Estereo {
  const s = estereo(D), N = [new Filtro('bp', 1300, 0.7), new Filtro('bp', 1700, 0.7)], L = new Filtro('lp', 2600); let f = 0, a = 0, b = 0.4;
  for (let i = 0; i < s.l.length; i++) { const t = i / SR; if (i % 64 === 0) { const q = 700 + 3600 * e(-t * 3.4) + 260 * sen(t * 9); N[0]!.pon(q, 0.7); N[1]!.pon(q * 1.2, 0.7); } f += (120 + 2300 * e(-t * 15)) / SR; a += 82 / SR; b += 123.7 / SR; const am = subida(t, 0.008) * bajada(t, D, Math.min(0.5, D * 0.45)) * (0.82 + 0.18 * sen(t * 31)), v = L.p(sierra(a, 82 / SR) * 0.55 + sierra(b, 123.7 / SR) * 0.4) + sen(f) * e(-t * 7) * 0.8 + sen(46 * t) * 0.45; s.l[i] = T(1.7 * (v + N[0]!.p(r.n()) * 1.25) * am) * 0.85; s.r[i] = T(1.7 * (v + N[1]!.p(r.n()) * 1.25) * am) * 0.85; }
  return s;
}
function agua(r: Ruido): Estereo {
  const D = 1.5, s = estereo(D), F = [new Filtro('bp', 900, 0.7), new Filtro('bp', 1100, 0.7)];
  for (let i = 0; i < s.l.length; i++) { const t = i / SR; if (i % 64 === 0) { const q = 700 + 2600 * Math.min(1, t * 6) * e(-t * 0.8); F[0]!.pon(q, 0.75); F[1]!.pon(q * 1.15, 0.75); } const am = subida(t, 0.012) * e(-t * 4.4) * bajada(t, D, 0.3) * 1.9; s.l[i] = F[0]!.p(r.n()) * am; s.r[i] = F[1]!.p(r.n()) * am; }
  for (let k = 0; k < 22; k++) { const t0 = r.entre(0.05, 1.2), f0 = r.entre(380, 1100), d = r.entre(0.02, 0.06), g = 0.16 * (1 - t0 / 1.5), p = r.u(), i0 = Math.round(t0 * SR); let f = 0; for (let i = 0; i < d * SR && i0 + i < s.l.length; i++) { const u = i / (d * SR); f += (f0 * (1 + 0.9 * u)) / SR; const v = sen(f) * Math.sin(Math.PI * u) * g; s.l[i0 + i]! += v * (1 - p); s.r[i0 + i]! += v * p; } }
  return s;
}
/** Volumen de partida de cada efecto dentro de la mezcla. */
export const NIVEL: Record<Sonido, number> = { golpe: 0.55, golpe_fuerte: 0.86, explosion: 0.95, espada: 0.5, choque_metal: 0.46, zumbido: 0.24, carga: 0.4, rayo: 0.6, viento: 0.24, pasos: 0.42, derrumbe: 0.5, latido: 0.75, disparo: 0.6, agua: 0.42, silencio: 0 };
const guardados = new Map<string, Onda | Estereo>();
/** Un efecto listo para mezclar. Los que duran lo que el plano reciben su duración. */
export function efecto(s: Sonido, dur: number, sem: number): Onda | Estereo | null {
  if (s === 'silencio') return null; const largo = ['zumbido', 'carga', 'viento', 'pasos', 'latido', 'disparo'].includes(s), d = largo ? Math.max(0.3, Math.round(Math.min(dur, 12) * 24) / 24) : 0, v = sem % 5, k = `${s}|${v}|${d}`; let o = guardados.get(k); if (o) return o;
  const r = new Ruido(v * 31 + s.length * 7 + s.charCodeAt(0));
  o = s === 'golpe' ? golpe(r) : s === 'golpe_fuerte' ? golpeFuerte(r) : s === 'explosion' ? explosion(r) : s === 'espada' ? espada(r) : s === 'choque_metal' ? choqueMetal(r) : s === 'zumbido' ? zumbido(r, d) : s === 'carga' ? carga(r, d) : s === 'rayo' ? rayo(r) : s === 'viento' ? viento(r, d) : s === 'pasos' ? pasos(r, d) : s === 'derrumbe' ? derrumbe(r) : s === 'latido' ? latido(r, d) : s === 'disparo' ? disparo(r, d) : agua(r);
  if (guardados.size > 90) guardados.delete(guardados.keys().next().value!); guardados.set(k, o); return o;
}
