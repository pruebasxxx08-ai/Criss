// La tira de fotogramas: cada dibujo del plano, uno a uno, como en una mesa de animación.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Plano, Proyecto } from '../nucleo/tipos';
import { leerArchivo } from '../nucleo/almacen';
import { golpeDe } from '../dibujo/escena';
import { medidas } from '../montaje/bocetos';
import { type Clip, abrirClip, lector } from '../montaje/codec';
import { type Tramo, segundoClip, tramos } from '../montaje/linea';
import { mapa } from '../montaje/medios';
import { pintar } from '../montaje/pintar';
import { descanso } from './lienzos';
import { MARCA } from './textos';

/** Los fotogramas que quedan en la película, con su número dentro del plano. */
export const quedan = (x: Pick<Plano, 'dur' | 'marcas'>): number[] => { const r: number[] = []; for (let f = 0; f < x.dur; f++) if (x.marcas[f] !== 'quitar') r.push(f); return r.length ? r : [0]; };
/** El dibujo que se ve en un fotograma: los sostenidos enseñan el anterior. */
export function dibujoDe(x: Pick<Plano, 'marcas'>, f: number): number { while (f > 0 && (x.marcas[f] === 'repetir' || x.marcas[f] === 'quitar')) f--; return f; }

// ---------- miniaturas ----------
let clipAbierto: { id: string; c: Promise<Clip | null> } | null = null;
const clipDe = (id: string): Promise<Clip | null> => { if (clipAbierto?.id !== id) { void clipAbierto?.c.then((c) => c?.entrada.dispose?.()); clipAbierto = { id, c: leerArchivo(id).then(abrirClip).catch(() => null) }; } return clipAbierto.c; };
async function mini(c: HTMLCanvasElement, p: Proyecto, t: Tramo, f: number, vale: () => boolean): Promise<void> {
  const g = c.getContext('2d')!, W = c.width, H = c.height, x = t.plano, d = dibujoDe(x, f), pon = (im: Parameters<typeof pintar>[6]) => pintar(g, W, H, p, im ? t : { ...t, fuente: 'boceto' }, d, im, { limpio: true });
  if (t.fuente === 'video' && x.video?.blob) { const k = await clipDe(x.video.blob); if (!vale()) return; if (k) { const q = await lector(k, W, H).getCanvas(Math.min(segundoClip(x, d), Math.max(0, k.dur - 0.02))); if (vale() && q) pon({ src: q.canvas as HTMLCanvasElement, w: q.canvas.width, h: q.canvas.height }); return; } }
  if (t.fuente !== 'boceto' && x.imagen?.blob) { const im = await mapa(x.imagen.blob); if (vale()) pon(im); return; } pon(null);
}
/** Dibuja las celdas de una en una, sin frenar la película. */
const fila: { hacer: () => Promise<void> }[] = []; let trabajando = false;
async function turno(): Promise<void> { if (trabajando) return; trabajando = true; while (fila.length) { if (descanso.value) { await new Promise((r) => setTimeout(r, 160)); continue; } try { await fila.shift()!.hacer(); } catch { /* una celda sin dibujo no detiene a las demás */ } await new Promise((r) => setTimeout(r, 0)); } trabajando = false; }

function Celda({ p, t, f, w, h, sel, golpe, al, firma }: { p: Proyecto; t: Tramo; f: number; w: number; h: number; sel: boolean; golpe: boolean; al: (f: number) => void; firma: string }) {
  const r = useRef<HTMLCanvasElement>(null), m = t.plano.marcas[f], tr = t.plano.trazos[f]?.length;
  useEffect(() => { let vivo = true; const j = { hacer: async () => { const c = r.current; if (vivo && c) await mini(c, p, t, f, () => vivo); } }; fila.push(j); void turno(); return () => { vivo = false; const i = fila.indexOf(j); if (i >= 0) fila.splice(i, 1); }; }, [firma, f, w]);
  return <button type="button" tabIndex={-1} class={`celda${sel ? ' sel' : ''}${golpe ? ' golpe' : ''}${m ? ` m-${m}` : ''}`} style={{ left: `${f * (w + 4)}px`, width: `${w}px` }} aria-label={`Fotograma ${f + 1}${golpe ? ', aquí cae el golpe' : ''}${m ? `, ${MARCA[m].nombre}` : ''}`} aria-current={sel ? 'true' : undefined} onClick={() => al(f)}><canvas ref={r} width={w * 2} height={h * 2} style={{ height: `${h}px` }} /><span>{f + 1}{m ? <b>{MARCA[m].nombre}</b> : golpe ? <b>Golpe</b> : tr ? <b>Trazo</b> : null}</span></button>;
}
export function Tira({ p, x, sel, al }: { p: Proyecto; x: Plano; sel: number; al: (f: number) => void }) {
  const r = useRef<HTMLDivElement>(null), [ve, mira] = useState<[number, number]>([0, 14]), [mw, mh] = medidas(p, 16), alto = p.ajustes.formato === '9:16', w = alto ? 58 : 104, h = Math.round((w * mh) / mw), paso = w + 4, t = useMemo(() => tramos({ planos: [x] })[0]!, [x]);
  // Solo cambia cuando cambia el dibujo, no al mover el cursor.
  const firma = useMemo(() => JSON.stringify([x.id, x.accion, x.quien, x.encuadre, x.camara, x.dur, x.golpe, x.efectos, x.marcas, x.trazos, x.fuente, x.recorte, x.velocidad, x.imagen?.blob, x.video?.blob, p.montaje.cadencia, p.montaje.franjas, p.escenario?.tipo, p.escenario?.hora, p.luchadores?.map((l) => l.aspecto)]), [x, p.montaje, p.escenario, p.luchadores]);
  const mide = () => { const c = r.current; if (!c) return; const a = Math.max(0, Math.floor(c.scrollLeft / paso) - 3), b = Math.ceil((c.scrollLeft + c.clientWidth) / paso) + 3; mira((q) => (q[0] === a && q[1] === b ? q : [a, b])); };
  useLayoutEffect(() => { mide(); const o = new ResizeObserver(mide); if (r.current) o.observe(r.current); return () => o.disconnect(); }, [paso, x.id]);
  useLayoutEffect(() => { const c = r.current; if (!c) return; const a = sel * paso; if (a < c.scrollLeft + paso || a + paso * 2 > c.scrollLeft + c.clientWidth) c.scrollLeft = Math.max(0, a - c.clientWidth * (descanso.value ? 0.25 : 0.45)); mide(); }, [sel, x.id, paso]);
  const g = golpeDe(x), fs: number[] = []; for (let f = ve[0]; f < Math.min(x.dur, ve[1]); f++) fs.push(f);
  return <div class="tira" ref={r} role="group" tabIndex={0} aria-label={`Fotogramas del plano. Está elegido el ${sel + 1} de ${x.dur}. Usa las flechas para cambiar.`} onScroll={mide} onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); e.stopPropagation(); al(Math.max(0, Math.min(x.dur - 1, sel + d))); } }}><div style={{ width: `${x.dur * paso}px`, height: `${h + 30}px` }}>{fs.map((f) => <Celda key={`${x.id}-${f}`} p={p} t={t} f={f} w={w} h={h} sel={f === sel} golpe={f === g} al={al} firma={firma} />)}</div></div>;
}
