// Música original de la app. Se compone sola: el compás se ajusta para que cada acto empiece en su primer tiempo
// y para que el remate caiga en el golpe que decide la pelea. No usa melodías de nadie.
import { type Estereo, type Onda, DOSPI, Filtro, Ruido, SR, estereo, onda, poner, sierra } from './dsp';

export type Estilo = 'taiko' | 'electrica' | 'tension';
export interface Seccion { t0: number; t1: number; /** De 0 a 1. */ nivel: number; papel: 'intro' | 'sube' | 'alto' | 'cima' | 'final' }
const e = Math.exp, T = Math.tanh, sen = (f: number) => Math.sin(DOSPI * f), hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

// ---------- instrumentos ----------
const caja = new Map<string, Onda | Estereo>();
const una = <X extends Onda | Estereo>(k: string, f: () => X): X => { let o = caja.get(k); if (!o) { o = f(); if (caja.size > 260) caja.clear(); caja.set(k, o); } return o as X; };
const tambor = (k: string, D: number, f0: number, f1: number, caeF: number, cae: number, ruido: number, corte: number, fuerza: number): Onda => una(`t-${k}`, () => {
  const o = onda(D), r = new Ruido(k.length * 91 + f0), F = new Filtro('bp', corte, 0.8); let f = 0;
  for (let i = 0; i < o.length; i++) { const t = i / SR; f += (f0 + f1 * e(-t * caeF)) / SR; o[i] = T(fuerza * (sen(f) * e(-t * cae) + 0.35 * sen(f * 1.59) * e(-t * cae * 1.8) + F.p(r.n()) * e(-t * 46) * ruido)) * 0.85 * Math.min(1, (D - t) / 0.05); }
  return o;
});
const odaiko = () => tambor('odaiko', 1.5, 48, 62, 22, 3.6, 0.9, 700, 1.7), nagado = () => tambor('nagado', 0.6, 92, 70, 30, 9, 0.9, 1100, 1.5), nagadoAlto = () => tambor('nagado-alto', 0.45, 136, 80, 34, 12, 0.9, 1500, 1.4);
const shime = () => tambor('shime', 0.16, 410, 160, 60, 34, 1.5, 3400, 1.3), bombo = () => tambor('bombo', 0.4, 47, 150, 42, 10, 1.1, 2600, 2.3), tom = () => tambor('tom', 0.5, 74, 90, 26, 8.5, 0.6, 900, 1.5);
const redoblante = (): Onda => una('snare', () => { const o = onda(0.34), r = new Ruido(77), F = new Filtro('hp', 1500), G = new Filtro('bp', 2600, 0.7); let f = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, n = r.n(); f += (178 + 120 * e(-t * 60)) / SR; o[i] = T(1.9 * (sen(f) * e(-t * 22) * 0.75 + (F.p(n) * 0.55 + G.p(n) * 0.6) * e(-t * 15))) * 0.8 * Math.min(1, (0.34 - t) / 0.03); } return o; });
const plato = (D: number, k: string): Onda => una(`p-${k}`, () => { const o = onda(D), r = new Ruido(D * 100 + 5), F = new Filtro('hp', 6200); for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = F.p(r.n()) * e((-t / D) * 5) * 0.8 * Math.min(1, (D - t) / 0.02); } return o; });
const chapa = (): Onda => una('chapa', () => { const o = onda(0.42), ps = [2130, 3190, 4870, 6230]; for (let i = 0; i < o.length; i++) { const t = i / SR; let v = 0; for (let k = 0; k < 4; k++) v += sen(ps[k]! * t) * e(-t * (11 + k * 5)) * (0.4 / (1 + k * 0.4)); o[i] = v * 0.7; } return o; });
const palillo = (): Onda => una('palillo', () => { const o = onda(0.08), F = new Filtro('bp', 2400, 3), r = new Ruido(12); for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = (F.p(r.n()) * 1.6 + sen(1480 * t) * 0.5) * e(-t * 85); } return o; });
/** Cuerda pulsada, seca y con ataque de púa. */
const cuerda = (m: number, D: number, brillo: number): Onda => una(`c-${m}-${D}-${brillo}`, () => {
  const o = onda(D), N = Math.max(8, Math.round(SR / hz(m))), b = new Float32Array(N), r = new Ruido(m * 13 + 3), F = new Filtro('lp', 1400 + brillo * 5200); for (let i = 0; i < N; i++) b[i] = F.p(r.n()); let j = 0, y = 0;
  for (let i = 0; i < o.length; i++) { const k = (j + 1) % N, v = b[j]!; y = v * (0.5 + 0.18 * brillo) + b[k]! * (0.5 - 0.18 * brillo); b[j] = y * (0.9925 + 0.004 * brillo); j = k; const t = i / SR; o[i] = T(2.1 * (v + (i < 90 ? r.n() * 0.35 : 0))) * 0.62 * Math.min(1, (D - t) / 0.04); }
  return o;
});
/** Colchón de cuerdas: varias sierras algo desafinadas que se abren poco a poco. */
const colchon = (ms: readonly number[], D: number, abre: number, k: string): Estereo => una(`k-${ms.join('.')}-${D.toFixed(3)}-${abre}-${k}`, () => {
  const s = estereo(D), vs = ms.flatMap((m, i) => [-0.07, 0.06].map((d, q) => ({ p: hz(m + d) / SR, f: (i * 0.37 + q * 0.21) % 1, a: q }))), F = [new Filtro('lp', 500), new Filtro('lp', 500)], at = Math.min(0.5, D * 0.3), re = Math.min(0.5, D * 0.3);
  for (let i = 0; i < s.l.length; i++) { const t = i / SR; if (i % 64 === 0) { const q = 260 + abre * 2400 * (0.45 + 0.55 * Math.sin((Math.PI * t) / D)); F[0]!.pon(q, 0.9); F[1]!.pon(q * 1.06, 0.9); } let a = 0, b = 0; for (const v of vs) { v.f += v.p; const x = sierra(v.f, v.p); if (v.a) { a += x; b += x * 0.45; } else { b += x; a += x * 0.45; } } const am = Math.min(1, t / at) * Math.min(1, (D - t) / re) * (0.34 / Math.sqrt(vs.length)); s.l[i] = F[0]!.p(a) * am; s.r[i] = F[1]!.p(b) * am; }
  return s;
});
const bajo = (m: number, D: number, fuerza: number): Onda => una(`b-${m}-${D.toFixed(3)}-${fuerza}`, () => { const o = onda(D), F = new Filtro('lp', 600, 1.1), p = hz(m) / SR; let f = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; if (i % 32 === 0) F.pon(180 + 900 * fuerza * e(-t * 14), 1.2); f += p; o[i] = T(1.8 * (F.p(sierra(f, p)) + sen(f) * 0.7)) * 0.62 * Math.min(1, t / 0.004) * Math.min(1, (D - t) / 0.02) * (0.55 + 0.45 * e(-t * 6)); } return o; });
/** Acorde de quinta con saturación. `tapado` es la versión corta y seca. */
const quinta = (m: number, D: number, tapado: boolean): Estereo => una(`q-${m}-${D.toFixed(3)}-${tapado}`, () => {
  const s = estereo(D), ps = [m, m + 7, m + 12].map((x) => hz(x) / SR), f = [0, 0.3, 0.6, 0.2, 0.5, 0.8], L = [new Filtro('lp', 3400, 0.8), new Filtro('lp', 3100, 0.8)], H = [new Filtro('hp', 95), new Filtro('hp', 95)];
  for (let i = 0; i < s.l.length; i++) { const t = i / SR; let a = 0, b = 0; for (let k = 0; k < 3; k++) { f[k]! += ps[k]!; f[k + 3]! += ps[k]! * 1.0045; a += sierra(f[k]!, ps[k]!); b += sierra(f[k + 3]!, ps[k]!); } const am = Math.min(1, t / 0.003) * Math.min(1, (D - t) / 0.015) * (tapado ? e(-t * 26) : 0.75 + 0.25 * e(-t * 3)); s.l[i] = H[0]!.p(L[0]!.p(T(3.6 * a * am))) * 0.36; s.r[i] = H[1]!.p(L[1]!.p(T(3.6 * b * am))) * 0.36; }
  return s;
});
/** Voz principal: sierra con vibrato (eléctrica) o soplo de bambú (taiko). */
const voz = (m: number, D: number, tipo: 'filo' | 'soplo'): Onda => una(`v-${m}-${D.toFixed(3)}-${tipo}`, () => {
  const o = onda(D), F = new Filtro('lp', 3200, 1), N = new Filtro('bp', hz(m) * 2, 4), r = new Ruido(m); let f = 0;
  for (let i = 0; i < o.length; i++) { const t = i / SR, vib = 1 + 0.006 * sen(5.4 * t) * Math.min(1, Math.max(0, (t - 0.16) / 0.25)), p = (hz(m) * vib * (1 - 0.028 * e(-t * 22))) / SR; f += p; const am = Math.min(1, t / (tipo === 'soplo' ? 0.06 : 0.012)) * Math.min(1, (D - t) / 0.07); o[i] = tipo === 'filo' ? F.p(T(1.8 * (sierra(f, p) + 0.5 * sierra(f * 1.004 + 0.3, p)))) * am * 0.42 : (sen(f) * 0.62 + sen(f * 2) * 0.16 + sen(f * 3) * 0.05 + N.p(r.n()) * 0.5 * (0.45 + e(-t * 9))) * am * 0.55; }
  return o;
});

// ---------- composición ----------
interface Mesa { m: Estereo; rev: Onda; r: Ruido }
const paso = (s: string, i: number): number => { const c = s[i % s.length]; return c === 'X' ? 1 : c === 'x' ? 0.62 : c === 'o' ? 0.34 : 0; };
/** Motivo de ocho notas: pregunta y respuesta, dentro de la escala. */
const motivo = (r: Ruido, escala: readonly number[], base: number): number[] => { let g = r.pico([0, 2, 4]); const a = [g]; for (let i = 1; i < 8; i++) { g = Math.max(-2, Math.min(7, g + r.pico([-2, -1, -1, 1, 1, 2, 3]))); a.push(g); } a[7] = r.pico([0, 2]); return a.map((x) => base + escala[((x % 5) + 5) % 5]! + 12 * Math.floor(x / 5)); };

function taiko(z: Mesa, s: Seccion, i: number, mot: number[]): void {
  const D = s.t1 - s.t0, nb = Math.max(1, Math.round((D * 138) / 240)), bar = D / nb, q = bar / 16, n = s.nivel, { m, rev, r } = z;
  for (let b = 0; b < nb; b++) {
    const t = s.t0 + b * bar, relleno = b === nb - 1 && nb > 1 && s.papel !== 'final';
    poner(m, odaiko(), t, 0.62 + 0.25 * n, 0, rev, 0.25); if (n > 0.5) poner(m, odaiko(), t + 10 * q, 0.4 * n, 0.08, rev, 0.2);
    const N = n < 0.45 ? 'x.....x...x.....' : n < 0.75 ? 'X..x..x.X.x...x.' : 'X.xxX.x.X.xxx.xx', A = n < 0.45 ? '' : n < 0.75 ? '....x.......x.x.' : '..x.X..x..x.X.xx', S = n < 0.45 ? 'o...o...o...o...' : 'xoxoXoxoxoxoXoxx';
    for (let k = 0; k < 16; k++) {
      const h = r.entre(-0.0035, 0.0035), a = r.entre(0.88, 1.08); if (relleno && k >= 8) { poner(m, k % 3 ? nagado() : nagadoAlto(), t + k * q + h, (0.22 + 0.075 * (k - 8)) * (0.6 + 0.5 * n), k % 2 ? -0.25 : 0.25, rev, 0.18); continue; }
      const x = paso(N, k); if (x) poner(m, nagado(), t + k * q + h, x * 0.5 * a, -0.22, rev, 0.16); const y = A ? paso(A, k) : 0; if (y) poner(m, nagadoAlto(), t + k * q + h, y * 0.4 * a, 0.28, rev, 0.16); const w = paso(S, k); if (w) poner(m, shime(), t + k * q + h, w * 0.2 * (0.5 + n) * a, 0.12, rev, 0.08); if (n > 0.8 && k % 4 === 2) poner(m, chapa(), t + k * q, 0.12, -0.4, rev, 0.2);
    }
    if (n > 0.3) for (let k = 0; k < 8; k++) { const g = mot[(k + (b % 4 === 3 ? 3 : 0)) % 8]!; if (n < 0.6 && k % 2) continue; poner(m, cuerda(g - (n < 0.6 ? 12 : 0), 0.9, n < 0.6 ? 0.35 : 0.7), t + k * 2 * q, 0.3 + 0.16 * n * (k % 4 === 0 ? 1 : 0.6), k % 2 ? 0.34 : -0.3, rev, 0.35); }
    if (b % 2 === 0) { const L = Math.min(2, nb - b) * bar; poner(m, colchon(n > 0.7 ? [38, 45, 50, 57] : [38, 45], L + 0.25, 0.25 + 0.5 * n, `t${i}`), t, 0.42 + 0.3 * n, 0, rev, 0.3); if (n > 0.6) { const g = mot[(b / 2) % 8]!; poner(m, voz(g + 12, Math.min(L * 0.85, 2.6), 'soplo'), t + (b % 4 ? 2 * q : 0), 0.34, 0.16, rev, 0.55); } }
  }
}
const RUEDA = [40, 36, 43, 38];
function electrica(z: Mesa, s: Seccion, i: number, mot: number[]): void {
  const D = s.t1 - s.t0, nb = Math.max(1, Math.round((D * 164) / 240)), bar = D / nb, q = bar / 16, n = s.nivel, { m, rev, r } = z; poner(m, plato(1.7, 'crash'), s.t0, 0.3 + 0.16 * n, 0.2, rev, 0.25);
  for (let b = 0; b < nb; b++) {
    const t = s.t0 + b * bar, R = RUEDA[(b + (i % 2 ? 2 : 0)) % 4]!, relleno = b === nb - 1 && nb > 1; const K = n < 0.45 ? 'X.......X.......' : n < 0.8 ? 'X..x..x.X..x..x.' : 'X.xxX.x.X.xxX.xx', P = n < 0.45 ? '................' : 'X.xx.xx.X.xx.xxx';
    for (let k = 0; k < 16; k++) {
      const x = paso(K, k); if (x) poner(m, bombo(), t + k * q, x * 0.68); if (n >= 0.45 && (k === 4 || k === 12)) poner(m, redoblante(), t + k * q, 0.56, 0.05, rev, 0.14); if (relleno && k >= 10) poner(m, k % 2 ? redoblante() : tom(), t + k * q, 0.28 + 0.06 * (k - 10), k % 2 ? 0.2 : -0.2, rev, 0.12); if (k % (n > 0.7 ? 2 : 4) === 0) poner(m, plato(k % 8 === 4 ? 0.16 : 0.07, k % 8 === 4 ? 'ha' : 'hc'), t + k * q, (k % 4 ? 0.12 : 0.18) * (0.6 + 0.5 * n) * r.entre(0.85, 1.1), 0.3);
      if (k % 2 === 0) poner(m, bajo(R, q * 1.9, 0.5 + 0.5 * n), t + k * q, 0.34 + 0.08 * (k % 8 === 0 ? 1 : 0)); const y = paso(P, k); if (y && !(n > 0.7 && k === 0)) poner(m, quinta(R + 12, q * 1.6, true), t + k * q, y * 0.4, k % 4 ? -0.1 : 0.1);
    }
    if (n >= 0.7) poner(m, quinta(R + 12, bar * 0.96, false), t, 0.3, 0, rev, 0.1); else poner(m, colchon([R + 12, R + 19, R + 24], bar + 0.2, 0.55, `e${i}`), t, 0.5, 0, rev, 0.25);
    if (n > 0.55) for (let k = 0; k < 8; k++) { const g = mot[(k + (b % 4 === 2 ? 2 : 0)) % 8]!, largo = k === 3 || k === 7; if (b % 4 === 3 && k > 5) continue; if (k % 2 && n < 0.8) continue; poner(m, voz(g + 12, q * (largo ? 3.4 : 1.8), 'filo'), t + k * 2 * q, 0.27, 0.14, rev, 0.4); poner(m, voz(g + 12, q * 1.8, 'filo'), t + k * 2 * q + q * 3, 0.07, -0.45, rev, 0.3); }
  }
}
const OST = [38, 38, 39, 38, 41, 38, 39, 36];
function tension(z: Mesa, s: Seccion, i: number, mot: number[]): void {
  const D = s.t1 - s.t0, nb = Math.max(1, Math.round((D * 96) / 240)), bar = D / nb, q = bar / 16, n = s.nivel, { m, rev, r } = z;
  for (let b = 0; b < nb; b++) {
    const t = s.t0 + b * bar; poner(m, odaiko(), t, 0.5 + 0.35 * n, 0, rev, 0.5); if (n > 0.55) { poner(m, nagado(), t + 6 * q, 0.34, -0.2, rev, 0.3); poner(m, nagado(), t + 12 * q, 0.42, 0.2, rev, 0.3); }
    for (let k = 0; k < 8; k++) { const g = OST[(k + (b % 2) * 3) % 8]!; poner(m, bajo(g, q * 1.25, 0.35 + 0.65 * n), t + k * 2 * q, 0.3 + 0.2 * n * (k % 4 === 0 ? 1 : 0.6), k % 2 ? 0.12 : -0.12, rev, 0.12); if (n > 0.75) poner(m, bajo(g + 12, q * 0.8, 1), t + (k * 2 + 1) * q, 0.2, k % 2 ? -0.3 : 0.3, rev, 0.12); }
    for (let k = 0; k < 4; k++) poner(m, palillo(), t + k * 4 * q, 0.16 + 0.1 * n, k % 2 ? 0.5 : -0.5, rev, 0.35);
    if (b % 2 === 0) { const L = Math.min(2, nb - b) * bar; poner(m, colchon(b % 4 ? [50, 56, 57, 63] : [50, 51, 57, 62], L + 0.3, 0.3 + 0.7 * n, `n${i}`), t, 0.42 + 0.4 * n, 0, rev, 0.4); if (n > 0.5) poner(m, voz(mot[(b / 2 + i) % 8]! + 12, Math.min(3.2, L * 0.9), 'soplo'), t + 4 * q, 0.22, r.entre(-0.3, 0.3), rev, 0.8); }
  }
}
/** El remate: acorde largo en el golpe que decide y silencio poco a poco. */
function remate(z: Mesa, s: Seccion, est: Estilo): void {
  const D = s.t1 - s.t0, { m, rev } = z, ac = est === 'electrica' ? [40, 47, 52, 55, 59] : est === 'taiko' ? [38, 45, 50, 57, 62] : [38, 45, 50, 53, 57]; poner(m, odaiko(), s.t0, 1, 0, rev, 0.7); poner(m, bombo(), s.t0, 0.5); poner(m, plato(2.4, 'fin'), s.t0, 0.32, 0, rev, 0.4);
  if (est === 'electrica') poner(m, quinta(40, Math.min(3.4, D), false), s.t0, 0.44, 0, rev, 0.3); if (D < 1) return; poner(m, colchon(ac, Math.max(1, D - 0.1), 0.6, 'fin'), s.t0, 0.85, 0, rev, 0.6);
  for (let k = 1; k * 1.45 < D - 1.1; k++) { poner(m, odaiko(), s.t0 + k * 1.45, 0.42 / k ** 0.55, 0, rev, 0.6); if (est !== 'electrica') poner(m, cuerda(ac[(k * 2) % ac.length]! + 12, 1.6, 0.4), s.t0 + k * 1.45 + 0.36, 0.34 / k ** 0.4, k % 2 ? 0.3 : -0.3, rev, 0.7); }
}
/** Compone la música de una pelea y la suma a la mezcla. Avisa entre secciones para no bloquear la pantalla. */
export async function componer(est: Estilo, secs: readonly Seccion[], sem: number, m: Estereo, rev: Onda, respira: () => Promise<void>): Promise<void> {
  const r = new Ruido(sem), z: Mesa = { m, rev, r }, esc = est === 'electrica' ? [0, 3, 5, 7, 10] : [0, 1, 5, 7, 8], mot = motivo(r, esc, est === 'electrica' ? 52 : 62), otro = motivo(r, esc, est === 'electrica' ? 52 : 62);
  for (let i = 0; i < secs.length; i++) { const s = secs[i]!; if (s.t1 - s.t0 < 0.25) continue; if (s.papel === 'final') remate(z, s, est); else (est === 'taiko' ? taiko : est === 'electrica' ? electrica : tension)(z, s, i, i % 2 ? otro : mot); await respira(); }
}
