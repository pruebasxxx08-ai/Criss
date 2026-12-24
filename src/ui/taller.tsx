// Lo que comparten varias estaciones: lo que se está escribiendo, los tropiezos y el pase a la siguiente.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { estacion, proyecto } from '../nucleo/estado';
import { enVivo, obra, pararObra, tropiezo } from '../nucleo/fabrica';
import { hayClaude } from '../ia/claude';
import { segundos } from '../nucleo/util';
import { Boton, Icono, Progreso } from './piezas';
import { fabricar, irA } from './ruta';
import { ESTACIONES } from './textos';

export function Cab({ titulo, children, acciones }: { titulo?: string; children?: ComponentChildren; acciones?: ComponentChildren }) { return <header class="cab"><div><h1>{titulo ?? ESTACIONES[estacion.value]!.nombre}</h1>{children ? <p>{children}</p> : null}</div>{acciones ? <div class="acciones">{acciones}</div> : null}</header>; }
export const Siguiente = ({ texto, nota, no }: { texto?: string; nota?: string; no?: boolean }) => { const n = estacion.value + 1; return <div class="fin"><Boton tono="principal" disabled={!!no} onClick={() => irA(n)}>{texto ?? `Pasar a ${ESTACIONES[n]!.nombre.toLowerCase()}`}</Boton>{nota ? <p>{nota}</p> : null}</div>; };
/** Segundos que lleva algo en marcha. */
export function useReloj(desde: number | null): number { const [t, pon] = useState(Date.now()); useEffect(() => { if (desde === null) return; pon(Date.now()); const i = setInterval(() => pon(Date.now()), 1000); return () => clearInterval(i); }, [desde]); return desde === null ? 0 : Math.max(0, Math.floor((t - desde) / 1000)); }

/** Barra de trabajo: qué escribe Claude, cuánto lleva y cómo pararlo. */
export function Obra() {
  const o = obra.value, t = tropiezo.value, s = useReloj(o ? o.desde : null), r = useRef<HTMLDivElement>(null), p = proyecto.value;
  useEffect(() => { if (t && !t.detenido) r.current?.scrollIntoView({ block: 'nearest' }); }, [t]);
  if (o) {
    const paso = o.fase === 'poder' ? 0 : o.fase === 'reparto' ? 1 : 2 + o.acto, de = 2 + (o.actos || p.actos.length || 4), que = o.fase === 'poder' ? 'midiendo el poder de cada uno' : o.fase === 'reparto' ? 'inventando a los luchadores y el lugar' : `escribiendo el acto ${o.acto + 1} de ${o.actos}`, quien = o.con === 'claude' ? 'Claude está' : 'La app está';
    return <div class="obra" ref={r}><div class="fila"><span class="giro" aria-hidden="true" /><p aria-live="polite">{`${quien} ${que}`}</p><small>{[segundos(s), o.letras > 60 ? `${o.letras.toLocaleString('es')} letras` : '', enVivo.value.length ? `${enVivo.value.length} planos` : ''].filter(Boolean).join('. ')}</small><Boton chico onClick={pararObra}>Detener</Boton></div><Progreso k={(paso + Math.min(0.9, o.letras / (o.fase === 'poder' ? 2600 : o.fase === 'reparto' ? 4200 : 6500))) / de} titulo="Avance de la fábrica" />{o.con === 'claude' && s > 12 && o.letras < 10 ? <small>Si Claude te pide permiso para trabajar en esta página, acéptalo.</small> : null}</div>;
  }
  if (t) return <div class={`obra ${t.detenido ? '' : 'mal'}`} ref={r} role="alert"><div class="fila"><Icono n={t.detenido ? 'pausa' : 'alerta'} /><p>{t.detenido ? 'Lo detuviste. Lo que ya estaba escrito sigue aquí.' : t.texto}</p><Boton chico icono="repetir" onClick={() => void fabricar({ desde: t.fase })}>Seguir desde aquí</Boton>{hayClaude() ? <Boton chico onClick={() => void fabricar({ desde: t.fase, con: 'app' })}>Seguir sin Claude</Boton> : null}</div></div>;
  return null;
}
