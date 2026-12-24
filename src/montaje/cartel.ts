// Cartel en negro: solo letras. Cierra la pelea o da paso a la escena de después.
import type { Plano } from '../nucleo/tipos';
import { clamp } from '../dibujo/mates';

type G = CanvasRenderingContext2D;
export const TITULO = '"Dela Gothic One", "Arial Black", sans-serif', TEXTO = '"M PLUS 2", "Hiragino Sans", "Noto Sans", sans-serif';
/** Parte un texto en líneas que caben en `max`. */
export function lineas(g: G, t: string, max: number, tope = 3): string[] {
  const r: string[] = []; let a = ''; for (const w of t.split(' ')) { const n = a ? `${a} ${w}` : w; if (a && g.measureText(n).width > max) { r.push(a); a = w; } else a = n; } if (a) r.push(a);
  if (r.length > tope) { const c = r.slice(0, tope); c[tope - 1] += '…'; return c; } return r;
}
export function pintarCartel(g: G, W: number, H: number, x: Pick<Plano, 'titulo' | 'dur'>, f: number): void {
  const paso = Math.min(8, x.dur / 4), k = clamp(Math.min(f / paso, (x.dur - 1 - f) / paso)); g.save(); g.fillStyle = '#050507'; g.fillRect(0, 0, W, H); let s = Math.min(W * 0.06, H * 0.1); if (W < H) s = W * 0.085; g.font = `400 ${s}px ${TITULO}`;
  const l = lineas(g, x.titulo, W * 0.8); while (l.some((q) => g.measureText(q).width > W * 0.9) && s > 8) { s *= 0.92; g.font = `400 ${s}px ${TITULO}`; }
  g.globalAlpha = k; g.fillStyle = '#f4f1ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; l.forEach((q, i) => g.fillText(q, W / 2, H / 2 + (i - (l.length - 1) / 2) * s * 1.25)); g.restore();
}
