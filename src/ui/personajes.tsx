// Estación 4: cómo son los dos luchadores. Lo que se fija aquí se repite en todos los dibujos.
import { useRef, useState } from 'preact/hooks';
import type { Aspecto, Lado, Luchador, Proyecto } from '../nucleo/tipos';
import { avisar, editarLuchador, proyecto } from '../nucleo/estado';
import { fallo } from '../nucleo/plataforma';
import { meterFicha } from '../nucleo/importar';
import { nombreArchivo } from '../nucleo/util';
import { describir } from '../ia/describir';
import { ordenFicha } from '../ia/dibujante';
import { fotoFicha, pintarFicha } from '../montaje/bocetos';
import { descargar } from '../montaje/exportar';
import { pedirFicha } from '../motores/cola';
import { Fuera, Generar, Tarea, Traer, Versiones, enMarcha } from './generar';
import { BandaTaller, OtraVez } from './gratis';
import { kling } from '../motores/cola';
import { Figura, Foto, useLienzo } from './lienzos';
import { Boton, Campo, ColorDe, Copiar, Deslizador, Lista, Varias, elegirArchivos } from './piezas';
import { Cab, Siguiente } from './taller';
import { ARMA, ATUENDO, COMPLEXION, ELEMENTO, EXTRA, MIRADA, PEINADO } from './textos';

const Guia = ({ l }: { l: Luchador }) => { const r = useLienzo((g, w, h) => pintarFicha(g, w, h, l), [l], { fijo: true, tope: 1100 }); return <canvas ref={r} class="dibujo" role="img" aria-label={`Guía de ${l.nombre}: de frente, de lado, de espaldas y la cara`} />; };
function Ficha({ p, l }: { p: Proyecto; l: Luchador }) {
  const [va, pon] = useState(false), f = l.ficha, d = { en: 'ficha', id: l.lado } as const;
  const sube = (fs: File[]) => { if (!fs[0]) return; pon(true); meterFicha(l.lado, fs[0]).then(() => avisar(`Ficha de ${l.nombre} guardada.`, 'bien'), (e) => avisar(fallo(e, 'archivo').texto, 'mal')).finally(() => pon(false)); };
  const guarda = async () => { const r = await descargar(await fotoFicha(l), `guia-${nombreArchivo(l.nombre)}.jpg`); avisar(r.texto, r.bien ? 'bien' : 'mal'); };
  return <section class="ficha" aria-label={`Ficha de ${l.nombre}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); sube([...(e.dataTransfer?.files ?? [])]); }}>
    <div class="hoja">{f ? (f.blob || f.portada ? <Foto r={f} alt={`Ficha de ${l.nombre}`} /> : <div class="lejos"><p>La ficha está lista en Kling.</p><div class="acciones"><Traer r={f} d={d} /><Fuera r={f} /></div></div>) : <Guia l={l} />}</div>
    <p class="pie">{f ? 'Esta ficha acompaña a cada dibujo para que el personaje salga siempre igual.' : 'Guía hecha por la app. El taller dibuja la ficha de verdad con el primer pedido, y con ella el personaje sale igual en todos los planos.'}</p>
    {l.tarea ? <Tarea t={l.tarea} d={d} /> : null}
    <div class="acciones">{kling.value.fase === 'lista' ? <Generar que="imagen" t={l.tarea} hacer={() => pedirFicha(l.lado)}>{f ? 'Dibujar otra' : 'Dibujar la ficha'}</Generar> : null}{f ? <OtraVez que="imagen" va={l.rehacer === 'imagen'} al={(si) => editarLuchador(l.lado, (x) => { if (si) { x.rehacer = 'imagen'; x.semilla = (x.semilla ?? 0) + 1; } else { delete x.rehacer; x.semilla = Math.max(0, (x.semilla ?? 1) - 1); } }, false)} /> : null}<Boton icono="subir" ocupado={va} disabled={va || enMarcha(l.tarea)} onClick={() => elegirArchivos('image/*', false, sube)}>Subir ficha</Boton><Copiar texto={() => ordenFicha(p, l)}>Copiar orden</Copiar><Boton icono="bajar" onClick={() => void guarda()}>Guardar guía</Boton></div>
    <Versiones l={l.fichas} elegida={f} titulo="Otras fichas" al={(r) => editarLuchador(l.lado, (x) => { x.ficha = r; })} />
  </section>;
}
function Taller({ p, l }: { p: Proyecto; l: Luchador }) {
  const a = l.aspecto, k = l.lado, [giro, gira] = useState(32), arr = useRef<{ x: number; g: number } | null>(null), viejo = l.aspectoEn !== describir(a) && cambio.has(`${p.id}-${k}`);
  const ed = (fn: (x: Luchador) => void, j: string) => editarLuchador(k, fn, `${k}-${j}`), pon = <K extends keyof Aspecto>(c: K, v: Aspecto[K]) => ed((x) => { const igual = x.aspectoEn === describir(x.aspecto); x.aspecto[c] = v; if (igual) x.aspectoEn = describir(x.aspecto); else cambio.add(`${p.id}-${k}`); }, c);
  // Con la ficha ya dibujada, manda ella: el muñeco solo hace falta para cambiar el aspecto.
  const campo = k === 'A' ? 'var(--a)' : 'var(--b)', hecha = !!(l.ficha?.blob || l.ficha?.portada), ficha = <Ficha p={p} l={l} />, muneco = <>
    <div class="vitrina" style={{ background: campo }} onPointerDown={(e) => { arr.current = { x: e.clientX, g: giro }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (arr.current) gira(Math.max(-180, Math.min(180, Math.round(arr.current.g + (e.clientX - arr.current.x) * 0.6)))); }} onPointerUp={() => { arr.current = null; }} onPointerCancel={() => { arr.current = null; }}><Figura l={l} giro={giro} halo /></div>
    <Deslizador titulo={`Girar a ${l.nombre}`} oculto valor={giro} min={-180} max={180} paso={4} ver={(v) => `${v}°`} al={gira} /></>;
  return <article class={`personaje lado-${k.toLowerCase()}`}>
    {hecha ? ficha : muneco}
    <div class="quien"><Campo titulo="Nombre" valor={l.nombre} max={40} al={(v) => ed((x) => { x.nombre = v; }, 'n')} /><Campo titulo="Apodo" valor={l.apodo} max={70} al={(v) => ed((x) => { x.apodo = v; }, 'ap')} /></div>
    {hecha ? null : ficha}
    <details open={!hecha}><summary>Aspecto</summary>{hecha ? <div class="probador">{muneco}</div> : null}<div class="aspecto">
      <Lista titulo="Cuerpo" valor={a.complexion} op={COMPLEXION} al={(v) => pon('complexion', v)} /><Lista titulo="Peinado" valor={a.peinado} op={PEINADO} al={(v) => pon('peinado', v)} /><Lista titulo="Ropa" valor={a.atuendo} op={ATUENDO} al={(v) => pon('atuendo', v)} /><Lista titulo="Arma" valor={a.arma} op={ARMA} al={(v) => pon('arma', v)} /><Lista titulo="Mirada" valor={a.mirada} op={MIRADA} al={(v) => pon('mirada', v)} /><Lista titulo="Elemento" valor={a.elemento} op={ELEMENTO} al={(v) => pon('elemento', v)} />
      <ColorDe titulo="Piel" valor={a.piel} al={(v) => pon('piel', v)} /><ColorDe titulo="Pelo" valor={a.pelo} al={(v) => pon('pelo', v)} /><ColorDe titulo="Ojos" valor={a.ojos} al={(v) => pon('ojos', v)} /><ColorDe titulo="Ropa principal" valor={a.c1} al={(v) => pon('c1', v)} /><ColorDe titulo="Pantalón" valor={a.c2} al={(v) => pon('c2', v)} /><ColorDe titulo="Detalles" valor={a.c3} al={(v) => pon('c3', v)} /><ColorDe titulo="Energía" valor={a.aura} al={(v) => pon('aura', v)} /></div>
      <Varias titulo="Detalles (hasta 3)" valor={a.extras} op={EXTRA} max={3} al={(v) => pon('extras', v)} /></details>
    <div class="descrito"><Campo titulo="Descripción para el dibujante (en inglés)" idioma="en" lineas={4} max={900} valor={l.aspectoEn} al={(v) => ed((x) => { x.aspectoEn = v; cambio.delete(`${p.id}-${k}`); }, 'en')} />{viejo ? <div class="aviso-local"><p>Cambiaste el boceto y la descripción sigue diciendo lo de antes.</p><Boton chico icono="repetir" onClick={() => { cambio.delete(`${p.id}-${k}`); ed((x) => { x.aspectoEn = describir(x.aspecto); }, 'des'); }}>Describir el boceto</Boton></div> : null}</div>
    <details><summary>Técnicas y frase</summary><Campo titulo="Frase" valor={l.frase} max={160} al={(v) => ed((x) => { x.frase = v; }, 'fr')} />{l.tecnicas.map((t, i) => <div class="tecnica" key={i}><Campo titulo={`Técnica ${i + 1}`} valor={t.nombre} max={50} al={(v) => ed((x) => { x.tecnicas[i]!.nombre = v; }, `t${i}`)} /><Campo titulo="Qué hace" valor={t.que} max={200} al={(v) => ed((x) => { x.tecnicas[i]!.que = v; }, `q${i}`)} /></div>)}</details>
  </article>;
}
/** Bocetos tocados a mano cuya descripción en inglés se quedó atrás. */
const cambio = new Set<string>();
export function EstacionPersonajes() {
  const p = proyecto.value, ls = p.luchadores, [ve, pon] = useState<Lado>('A'); if (!ls) return <Cab>Los luchadores aparecen cuando el guion está escrito.</Cab>;
  return <><Cab>Fija cómo es cada uno: cambia lo que quieras y sigue.</Cab>
    <BandaTaller que="imagen" />
    <div class="cual" role="group" aria-label="Luchador">{ls.map((l) => <button key={l.lado} type="button" aria-pressed={ve === l.lado} class={ve === l.lado ? 'si' : ''} onClick={() => pon(l.lado)}>{l.nombre}</button>)}</div>
    <div class={`personajes ve-${ve.toLowerCase()}`}><Taller p={p} l={ls[0]} /><Taller p={p} l={ls[1]} /></div>
    <Siguiente nota={ls.every((l) => l.ficha) ? 'Las dos fichas están listas.' : 'Las fichas llegan con el primer pedido al taller.'} /></>;
}
