// La mezcla final: música, efectos y sonido propio de los clips, en un solo archivo estéreo a 48 kHz.
import { type Estereo, SR, aclarar, estereo, limitar, onda, poner, sala } from './dsp';
import { NIVEL, efecto } from './efectos';
import { componer } from './musica';
import type { PlanSonido } from './plan';

/** Sonido que ya traía un clip, colocado en su sitio. */
export interface PistaClip { canales: Float32Array[]; sr: number; /** Segundo de la película y segundo del clip por el que empieza. */ t: number; desde: number; dur: number; velocidad: number; g: number }
const quieta = async (): Promise<void> => undefined;

export async function mezclar(p: PlanSonido, respira: () => Promise<void> = quieta): Promise<Estereo> {
  const D = Math.max(0.1, p.dur), m = estereo(D), rev = onda(D); let n = 0;
  if (p.volEfectos > 0) for (const e of p.eventos) { const o = efecto(e.s, e.dur, e.sem); if (o) poner(m, o, e.t, NIVEL[e.s] * e.g * p.volEfectos, e.pan, rev, ['golpe', 'viento', 'zumbido', 'latido'].includes(e.s) ? 0.05 : 0.2); if (++n % 4 === 0) await respira(); }
  if (p.musica !== 'ninguna' && p.volMusica > 0) {
    const mu = estereo(D), rm = onda(D); await componer(p.musica, p.secciones, p.sem, mu, rm, respira);
    // La música se aparta en cada golpe y vuelve enseguida: así el impacto pesa más.
    const B = 240, nb = Math.ceil(m.l.length / B) + 1, g = new Float32Array(nb).fill(1); for (const h of p.huecos) for (let b = Math.max(0, Math.floor((h.t0 * SR) / B)), f = Math.min(nb, Math.ceil((h.t1 * SR) / B)); b < f; b++) g[b] = Math.min(g[b]!, h.f);
    let s = 1; for (let b = 0; b < nb; b++) { s += (g[b]! - s) * (g[b]! < s ? 0.5 : 0.02); g[b] = s; }
    const fin = D - 1.6, v = p.volMusica * 1.05; for (let i = 0; i < m.l.length; i++) { const b = (i / B) | 0, u = (i - b * B) / B, t = i / SR, k = (g[b]! + ((g[b + 1] ?? g[b]!) - g[b]!) * u) * v * (t > fin ? Math.max(0, (D - t) / 1.6) : 1); m.l[i]! += mu.l[i]! * k; m.r[i]! += mu.r[i]! * k; rev[i]! += rm[i]! * k; }
  }
  await respira(); const s = sala(rev); for (let i = 0; i < m.l.length; i++) { m.l[i]! += s.l[i]! * 0.55; m.r[i]! += s.r[i]! * 0.55; }
  await respira(); aclarar(m); return m;
}
/** Suma el sonido de los clips y deja la mezcla lista para escuchar. */
export function acabar(m: Estereo, clips: readonly PistaClip[] = []): Estereo {
  for (const c of clips) {
    const a = c.canales[0]; if (!a || c.g <= 0) continue; const b = c.canales[1] ?? a, i0 = Math.round(c.t * SR), n = Math.round(c.dur * SR), k = (c.sr / SR) * c.velocidad, o = c.desde * c.sr, sua = Math.min(480, n / 4);
    for (let i = 0; i < n; i++) { const j = i0 + i; if (j < 0) continue; if (j >= m.l.length) break; const q = o + i * k, w = Math.floor(q), u = q - w; if (w + 1 >= a.length) break; const v = c.g * Math.min(1, i / sua, (n - i) / sua); m.l[j]! += (a[w]! + (a[w + 1]! - a[w]!) * u) * v; m.r[j]! += (b[w]! + (b[w + 1]! - b[w]!) * u) * v; }
  }
  limitar(m); return m;
}
