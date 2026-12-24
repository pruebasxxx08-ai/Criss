// Línea de tiempo: qué se ve en cada fotograma de la película.
import { type Marca, type Plano, type Proyecto, type Recurso, FPS } from '../nucleo/tipos';
import { golpeDe } from '../dibujo/escena';

export type Fuente = 'video' | 'imagen' | 'boceto';
export interface Tramo {
  plano: Plano; i: number;
  /** Primer fotograma en la película y cuántos ocupa (sin los quitados). */
  desde: number; largo: number;
  /** Para cada fotograma de la película, el del plano que se dibuja. */
  cuadros: number[];
  fuente: Fuente;
}
/** Lo mejor que hay para un plano: el clip, si no la imagen, si no el boceto. */
export function fuenteDe(x: Pick<Plano, 'fuente' | 'video' | 'imagen'>): Fuente {
  const v = !!x.video?.blob, i = !!x.imagen?.blob;
  if (x.fuente === 'video' && v) return 'video'; if (x.fuente === 'imagen' && i) return 'imagen'; if (x.fuente === 'boceto') return 'boceto';
  return v ? 'video' : i ? 'imagen' : 'boceto';
}
export const recursoDe = (x: Plano): Recurso | undefined => { const f = fuenteDe(x); return f === 'video' ? x.video : f === 'imagen' ? x.imagen : undefined; };
/** Fotogramas que se ven de verdad: sin los quitados y con los repetidos apuntando al anterior. */
export function cuadrosDe(x: Pick<Plano, 'dur' | 'marcas'>): number[] {
  const r: number[] = []; let ult = 0;
  for (let f = 0; f < x.dur; f++) { const m = x.marcas[f]; if (m === 'quitar') continue; if (m !== 'repetir') ult = f; r.push(m === 'repetir' ? ult : f); }
  return r.length ? r : [0];
}
export function tramos(p: Pick<Proyecto, 'planos'>): Tramo[] {
  let t = 0; return p.planos.map((plano, i) => { const cuadros = cuadrosDe(plano), r: Tramo = { plano, i, desde: t, largo: cuadros.length, cuadros, fuente: fuenteDe(plano) }; t += cuadros.length; return r; });
}
export const largoDe = (ts: readonly Tramo[]): number => { const u = ts[ts.length - 1]; return u ? u.desde + u.largo : 0; };
/** Tramo que suena en el fotograma `f` (búsqueda binaria). */
export function tramoEn(ts: readonly Tramo[], f: number): Tramo | undefined {
  let a = 0, b = ts.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (ts[m]!.desde <= f) a = m; else b = m - 1; } return ts[a];
}
export const localDe = (t: Tramo, f: number): number => t.cuadros[Math.max(0, Math.min(t.largo - 1, Math.floor(f) - t.desde))]!;
/** Fotogramas que el clip se queda quieto en el golpe, mientras pasan los dibujos de impacto. */
export const paradaDe = (x: Pick<Plano, 'golpe' | 'dur' | 'accion' | 'efectos'>): number => { const h = golpeDe(x); return h < 0 ? 0 : Math.min(x.efectos.includes('remate') ? REMATE.length : x.efectos.includes('impacto') ? 3 : 0, Math.max(0, x.dur - h - 2)); };
/** Dibujos de impacto seguidos, cada uno distinto del anterior. */
export const REMATE: readonly Marca[] = ['impacto', 'impacto', 'negativo', 'cruz', 'cruz', 'lapiz', 'lapiz', 'rojo', 'negativo', 'impacto'];
/** Segundo del clip que toca en un fotograma del plano. */
export const segundoClip = (x: Plano, local: number): number => { const h = golpeDe(x), n = h >= 0 && local > h ? Math.max(h, local - paradaDe(x)) : local, s = x.recorte + (n / FPS) * x.velocidad, d = x.video?.dur; return d ? Math.min(s, Math.max(0, d - 0.03)) : s; };
export const TIPOS_FUENTE: Record<Fuente, string> = { video: 'Video', imagen: 'Imagen', boceto: 'Boceto' };
