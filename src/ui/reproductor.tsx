// La pantalla donde se ve la pelea. Comparte el visor con el montaje.
import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { FPS } from '../nucleo/tipos';
import { proyecto } from '../nucleo/estado';
import { reloj } from '../nucleo/util';
import { medidas } from '../montaje/bocetos';
import { Visor } from '../montaje/visor';
import { descanso } from './lienzos';
import { Boton } from './piezas';

/** Un visor por pantalla. Se cierra solo al salir. */
export function useVisor(): Visor {
  const r = useRef<Visor | null>(null), v = (r.current ??= new Visor()), p = proyecto.value;
  useLayoutEffect(() => { v.poner(p); }, [p]);
  useEffect(() => { const q = v.tocando.subscribe((t) => { descanso.value = t; }); return () => { q(); descanso.value = false; v.cerrar(); r.current = null; }; }, []);
  return v;
}
const callado = signal(false);
/** Lienzo del visor. `encima` recibe las herramientas que van sobre la imagen. */
export function Pantalla({ v, alto = 1080, encima, clase = '' }: { v: Visor; alto?: number; encima?: ComponentChildren; clase?: string }) {
  const r = useRef<HTMLCanvasElement>(null), p = proyecto.value, [w, h] = medidas(p, 16), toca = v.tocando.value;
  useLayoutEffect(() => {
    const c = r.current!, mide = () => { const b = c.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2, alto / Math.max(1, Math.min(b.width, b.height))), nw = Math.max(2, Math.round((b.width * k) / 2) * 2), nh = Math.max(2, Math.round((b.height * k) / 2) * 2); if (c.width !== nw || c.height !== nh) { c.width = nw; c.height = nh; } v.lienzo(c); };
    mide(); const o = new ResizeObserver(mide); o.observe(c); return () => { o.disconnect(); v.lienzo(null); };
  }, [p.ajustes.formato]);
  return <div class={`pantalla ${p.ajustes.formato === '9:16' ? 'alta' : ''} ${clase}`} style={{ aspectRatio: `${w} / ${h}` }}><canvas ref={r} role="img" aria-label={`Fotograma ${v.cuadro.value + 1}`} onClick={() => { if (!encima) alternar(v); }} />{encima}{!toca && !encima ? <button type="button" class="grande" aria-label="Reproducir la pelea" onClick={() => alternar(v)}><svg viewBox="0 0 24 24" width="38" height="38" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg></button> : null}</div>;
}
export const alternar = (v: Visor, rango: [number, number] | null = null, bucle = false): void => { if (v.tocando.value) v.parar(); else { if (!rango && v.cuadro.value >= v.largo.value - 1) v.ir(0); v.silencio(callado.value); void v.tocar(rango, bucle); } };
export function Mando({ v, children }: { v: Visor; children?: ComponentChildren }) {
  const f = v.cuadro.value, n = v.largo.value, t = v.tocando.value;
  return <div class="mando"><Boton solo={t ? 'Pausa' : 'Reproducir'} tono="principal" icono={t ? 'pausa' : 'play'} disabled={!n} onClick={() => alternar(v)} /><p class="tiempo"><b>{reloj(f)}</b><small>{`de ${reloj(n)}${v.mezclando.value ? '. Mezclando el sonido' : ''}`}</small></p>
    <input class="barra" type="range" min={0} max={Math.max(1, n - 1)} value={f} aria-label="Momento de la pelea" aria-valuetext={`${(f / FPS).toFixed(1)} segundos`} style={{ '--k': `${(f / Math.max(1, n - 1)) * 100}%` }} onInput={(e) => v.ir(Number(e.currentTarget.value))} />
    <Boton solo={callado.value ? 'Activar el sonido' : 'Silenciar'} tono="suave" icono={callado.value ? 'mudo' : 'sonido'} onClick={() => { callado.value = !callado.value; v.silencio(callado.value); }} />{children}</div>;
}
/** Reproductor sencillo: pantalla y mandos. */
export function Reproductor() { const v = useVisor(), [, pinta] = useState(0); useEffect(() => { pinta(1); }, []); return <div class="reproductor"><Pantalla v={v} alto={720} /><Mando v={v} /></div>; }
