// Quién pelea y cómo quieres el video. Lo usan la portada y la primera estación.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Ajustes, Luchador } from '../nucleo/tipos';
import { ESTILOS } from '../nucleo/tipos';
import { ESTILO } from '../ia/dibujante';
import { peleaEjemplo } from '../nucleo/ejemplo';
import { recorteDe } from '../nucleo/muestra';
import { segundos } from '../nucleo/util';
import { Cartel } from './lienzos';
import { Boton, Campo, Icono, Interruptor, Opciones } from './piezas';
import type { Borrador } from './ruta';
import { DURACIONES } from './textos';

const IDEAS = ['Una espadachina que pelea con el viento', 'Un gigante de piedra muy lento', 'Un monje que lee la mente', 'Una pirata con brazos de agua', 'Un cazador que nunca falla', 'Una herrera que golpea con fuego', 'Un relojero que domina los rayos', 'Una bailarina con dagas de hielo', 'Un boxeador que se crece con el dolor', 'Una reina que manda sobre las sombras', 'Un guardián de mil escudos', 'Una mensajera más rápida que el sonido'];
export function alAzar(): [string, string] { const i = Math.floor(Math.random() * IDEAS.length), j = (i + 1 + Math.floor(Math.random() * (IDEAS.length - 1))) % IDEAS.length; return [IDEAS[i]!, IDEAS[j]!]; }

/** Nombre en grande sobre el cartel. La letra se encoge para que el nombre quepa entero. */
function Nombre({ l, valor, al, alEnter }: { l: 'A' | 'B'; valor: string; al: (v: string) => void; alEnter: () => void }) {
  const n = Math.max(6, valor.length), k = Math.max(0.42, Math.min(1, 11 / n));
  return <div class={`nombre lado-${l.toLowerCase()}`}><label for={`nombre-${l}`}>{l === 'A' ? 'Primer luchador' : 'Segundo luchador'}</label><input id={`nombre-${l}`} type="text" maxLength={70} autocomplete="off" autocapitalize="words" enterkeyhint={l === 'A' ? 'next' : 'go'} placeholder={l === 'A' ? 'Escribe un nombre' : 'Contra quién'} value={valor} style={{ '--k': String(k) }} onInput={(e) => al(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (l === 'A') document.getElementById('nombre-B')?.focus(); else alEnter(); } }} /></div>;
}
export function Ring({ d, al, alEnter, luchadores, titulo, ejemplo }: { /** Los luchadores son los del ejemplo: la app trae sus figuras. */ ejemplo?: boolean | undefined; d: Borrador; al: (x: Partial<Borrador>, junta: string) => void; alEnter: () => void; luchadores?: [Luchador, Luchador] | undefined; titulo: string }) {
  const ej = useMemo(() => peleaEjemplo().luchadores!, []), [x, y] = luchadores ?? ej, suyo = !luchadores || ejemplo;
  return <div class="ring"><Cartel A={{ l: x, misterio: !luchadores && !!d.a.trim(), ...(suyo ? { recorte: recorteDe('A') } : {}) }} B={{ l: y, misterio: !luchadores && !!d.b.trim(), ...(suyo ? { recorte: recorteDe('B') } : {}) }} titulo={titulo} /><Nombre l="A" valor={d.a} al={(a) => al({ a }, 'a')} alEnter={alEnter} /><Nombre l="B" valor={d.b} al={(b) => al({ b }, 'b')} alEnter={alEnter} /></div>;
}
export function OpcionesDuelo({ d, al }: { d: Borrador; al: (x: Partial<Borrador>, junta: string) => void }) {
  const a = d.ajustes, pon = (x: Partial<Ajustes>, junta = '') => al({ ajustes: { ...a, ...x } }, junta), [mas, ver] = useState(!!(d.propioA || d.propioB || a.lugar || a.extra));
  const dur = DURACIONES.some((x) => x === a.segundos) ? DURACIONES : [...DURACIONES, a.segundos].sort((x, y) => x - y);
  return <div class="ajustes-duelo">
    <Opciones titulo="Duración" valor={a.segundos} op={dur.map((v) => ({ v, t: segundos(v) }))} al={(s) => pon({ segundos: s })} />
    <Opciones titulo="Formato" valor={a.formato} op={[{ v: '16:9', t: 'Horizontal', que: 'Para YouTube y televisión' }, { v: '9:16', t: 'Vertical', que: 'Para TikTok, Reels y Shorts' }] as const} al={(f) => pon({ formato: f })} />
    <Opciones titulo="Quién gana" valor={a.resultado} op={[{ v: 'auto', t: 'La escala de poder' }, { v: 'A', t: 'El primero' }, { v: 'B', t: 'El segundo' }] as const} al={(r) => pon({ resultado: r })} />
    <Opciones titulo="Dibujo" valor={a.estilo} op={ESTILOS.map((v) => ({ v, t: ESTILO[v].nombre, que: ESTILO[v].que }))} al={(e) => pon({ estilo: e })} />
    <div class="mas"><button type="button" class="abre" aria-expanded={mas} aria-controls="mas-opciones" onClick={() => ver(!mas)}><Icono n={mas ? 'arriba' : 'abajo'} t={18} />{mas ? 'Menos opciones' : 'Más opciones'}</button>
      {mas ? <div id="mas-opciones" class="dos">
        <Propio l="A" nombre={d.a} valor={d.propioA} al={(v) => al({ propioA: v }, 'pa')} /><Propio l="B" nombre={d.b} valor={d.propioB} al={(v) => al({ propioB: v }, 'pb')} />
        <Campo titulo="Lugar de la pelea" pista="Una ciudad flotante de noche" valor={a.lugar} max={160} al={(v) => pon({ lugar: v }, 'lugar')} />
        <Campo titulo="Algo que tiene que pasar" pista="Que se rompa un puente a la mitad" valor={a.extra} max={400} al={(v) => pon({ extra: v }, 'extra')} />
      </div> : null}</div>
  </div>;
}
function Propio({ l, nombre, valor, al }: { l: 'A' | 'B'; nombre: string; valor: string; al: (v: string) => void }) {
  const [si, pon] = useState(!!valor), n = nombre.trim() || (l === 'A' ? 'El primero' : 'El segundo'), antes = useRef(valor); useEffect(() => { if (valor) { antes.current = valor; pon(true); } }, [valor]);
  return <div class="propio"><Interruptor titulo={`${n} es un personaje mío`} valor={si} al={(v) => { pon(v); al(v ? antes.current : ''); }} />{si ? <Campo titulo="Cómo es y cómo pelea" lineas={3} max={600} pista="Pelo blanco corto, abrigo verde roto y una lanza. Pelea rápido y nunca retrocede." valor={valor} al={al} /> : null}</div>;
}
/** Lo que falta para poder empezar, o vacío si está todo. */
export const falta = (d: Pick<Borrador, 'a' | 'b'>): string => (!d.a.trim() && !d.b.trim() ? 'Escribe los dos luchadores.' : !d.a.trim() ? 'Falta el primer luchador.' : !d.b.trim() ? 'Falta el segundo luchador.' : '');
export const BotonAzar = ({ al }: { al: (a: string, b: string) => void }) => <Boton icono="repetir" onClick={() => al(...alAzar())}>Elegir por mí</Boton>;
