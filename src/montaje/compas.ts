// El golpe de verdad de cada clip. Quien anima decide en qué fotograma pega: aquí se busca mirando cuánto
// cambia la imagen, para que el sonido y la tinta de impacto caigan justo ahí.
import { type Plano, type Recurso, FPS } from '../nucleo/tipos';
import { type Clip, lector } from './codec';
import { paradaDe } from './linea';

/** Un fotograma visto en pequeño: su segundo, cuánto cambia respecto al anterior y cuánta luz tiene (de 0 a 1). */
export interface Pulso { s: number; cambio: number; luz: number }

/** Segundo en que pega el clip, o null si ningún momento destaca. El principio y el final no cuentan. */
export function golpeEn(ps: readonly Pulso[]): number | null {
  if (ps.length < 8) return null;
  const orden = ps.slice(1).map((x) => x.cambio).sort((a, b) => a - b), normal = Math.max(0.004, orden[orden.length >> 1]!), dur = ps[ps.length - 1]!.s + ps[1]!.s - ps[0]!.s;
  let mejor: number | null = null, nota = 0;
  for (let i = 2; i < ps.length - 1; i++) {
    const x = ps[i]!, k = x.s / dur, fuerza = x.cambio / normal, destello = Math.max(0, x.luz - Math.min(ps[i - 1]!.luz, ps[i - 2]!.luz));
    if (k < 0.15 || k > 0.88 || ((fuerza < 2.2 || x.cambio < 0.012) && destello < 0.14)) continue;
    const n = (Math.min(fuerza, 12) + destello * 20) * (1 - 0.4 * Math.abs(k - 0.45)); if (n > nota) { nota = n; mejor = x.s; }
  }
  return mejor;
}

const ANCHO = 48, ALTO = 28;
/** Recorre el clip en miniatura. Los videos largos se dejan: ahí no hay un solo golpe que buscar. */
export async function medirClip(c: Clip): Promise<number | null> {
  if (c.dur > 12) return null;
  const l = document.createElement('canvas'); l.width = ANCHO; l.height = ALTO; const g = l.getContext('2d', { willReadFrequently: true }); if (!g) return null;
  const ps: Pulso[] = []; let antes: Uint8Array | null = null;
  for await (const q of lector(c, ANCHO, ALTO).canvases()) {
    g.drawImage(q.canvas, 0, 0, ANCHO, ALTO); const d = g.getImageData(0, 0, ANCHO, ALTO).data, y = new Uint8Array(ANCHO * ALTO); let luz = 0, cambio = 0;
    for (let i = 0; i < y.length; i++) { const v = (d[i * 4]! * 54 + d[i * 4 + 1]! * 183 + d[i * 4 + 2]! * 19) >> 8; y[i] = v; luz += v; if (antes) cambio += Math.abs(v - antes[i]!); }
    ps.push({ s: q.timestamp, cambio: cambio / y.length / 255, luz: luz / y.length / 255 }); antes = y;
  }
  return golpeEn(ps);
}

/** Cuadra el plano con el golpe de su clip: si sobra clip, eligiendo el trozo; si no, moviendo el golpe del plano. */
export function cuadrar(x: Plano, r: Recurso | undefined = x.video): void {
  if (!r?.golpe || !r.dur || x.golpe < 0) return;
  const sobra = Math.max(0, r.dur - ((x.dur - paradaDe(x)) / FPS) * x.velocidad), recorte = Math.min(sobra, Math.max(0, r.golpe - (x.golpe / FPS) * x.velocidad));
  const g = Math.round(((r.golpe - recorte) / x.velocidad) * FPS); if (g < 2 || g > x.dur * 0.9) return;
  x.recorte = Math.round(recorte * 1000) / 1000; x.golpe = g;
}
