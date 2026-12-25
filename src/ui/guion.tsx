// Estación 3: la pelea escrita plano a plano.
import { useRef, useState } from 'preact/hooks';
import { type Lado, type Plano, type Proyecto, CAMARAS, ENCUADRES, FPS, TONOS } from '../nucleo/tipos';
import { avisar, editar, editarPlano, plano, proyecto } from '../nucleo/estado';
import { enVivo, obra, reescribirActo } from '../nucleo/fabrica';
import { fallo } from '../nucleo/plataforma';
import { esCancelado, plural, segundos, uid } from '../nucleo/util';
import { DUR_MAX, DUR_MIN, GOLPE_EN } from '../nucleo/validar';
import { hayClaude } from '../ia/claude';
import { cambiarPlano } from '../ia/guionista';
import { hacerPlano } from '../ia/plantillas';
import { guionTexto } from '../montaje/exportar';
import { Boceto, Foto } from './lienzos';
import { Boton, Campo, Confirmar, Copiar, Deslizador, Dialogo, Lista, Menu, Varias } from './piezas';
import { Reproductor } from './reproductor';
import { abierto, fabricar, irA } from './ruta';
import { Cab, Obra, Siguiente } from './taller';
import { ACCION, CAMARA, EFECTO, ENCUADRE, SONIDO, TONO } from './textos';

export const corto = (p: Proyecto, l: Lado): string => p.luchadores?.[l === 'A' ? 0 : 1].nombre.split(' ')[0] ?? l;
const quienHabla = (p: Proyecto, l: 'A' | 'B' | 'narrador'): string => (l === 'narrador' ? 'Narrador' : corto(p, l));

const mayus = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

// ---------- cambios de orden ----------
const mover = (id: string, d: number): void => editar((p) => { const i = p.planos.findIndex((x) => x.id === id), j = i + d, x = p.planos[i], y = p.planos[j]; if (!x || !y) return; const acto = y.acto; p.planos.splice(i, 1); p.planos.splice(j, 0, x); x.acto = acto; });
const duplicar = (id: string): void => editar((p) => { const i = p.planos.findIndex((x) => x.id === id), x = p.planos[i]; if (!x) return; const n = structuredClone(x); n.id = uid('p'); delete n.tarea; p.planos.splice(i + 1, 0, n); });
const quitar = (id: string): void => { const x = plano(id); if (!x) return; if (x.tarea && x.tarea.estado !== 'error' && x.tarea.estado !== 'dudoso') { avisar('Ese plano tiene un trabajo en marcha en Kling. Espera a que termine.', 'mal'); return; } editar((p) => { p.planos = p.planos.filter((y) => y.id !== id); }); avisar('Plano quitado. Puedes recuperarlo con Deshacer.'); };
function insertar(acto: number, tras: string | null): void {
  const p = proyecto.value, i = tras ? p.planos.findIndex((x) => x.id === tras) + 1 : (() => { const l = p.planos.map((x) => x.acto).lastIndexOf(acto); return l < 0 ? p.planos.filter((x) => x.acto < acto).length : l + 1; })(), x = hacerPlano(p, 'punetazo', p.poder?.ganador ?? 'A', acto, {}, i);
  editar((q) => { q.planos.splice(i, 0, x); }); abierto.value = { id: x.id, como: 'guion' };
}

function Fila({ p, x, i, vivo }: { p: Proyecto; x: Plano; i: number; vivo?: boolean }) {
  const no = !!obra.value, abre = () => { abierto.value = { id: x.id, como: 'guion' }; };
  return <li class={`plano lado-${x.quien.toLowerCase()}${vivo ? ' nuevo' : ''}`}><button type="button" class="cuadro" disabled={!!vivo} aria-label={`Editar el plano ${i + 1}: ${x.titulo}`} onClick={abre}>{x.imagen?.blob ? <Foto r={x.imagen} alt="" /> : <Boceto p={p} x={x} />}<span class="num">{i + 1}</span></button>
    <div class="texto"><h3>{x.titulo}</h3><p>{x.descripcion}</p>{x.dialogo ? <p class="dice"><b class={x.dialogo.quien === 'narrador' ? '' : `lado-${x.dialogo.quien.toLowerCase()}`}>{quienHabla(p, x.dialogo.quien)}:</b> {x.dialogo.texto}</p> : null}<small>{[ACCION[x.accion], ENCUADRE[x.encuadre], segundos(x.dur / FPS)].join(', ')}</small></div>
    {vivo ? null : <div class="hace"><Boton solo={`Editar el plano ${i + 1}`} tono="suave" icono="lapiz" disabled={no} onClick={abre} /><Menu titulo={`Más opciones del plano ${i + 1}`} op={[{ t: 'Subir', icono: 'arriba', no: no || i === 0, hacer: () => mover(x.id, -1) }, { t: 'Bajar', icono: 'abajo', no: no || i === p.planos.length - 1, hacer: () => mover(x.id, 1) }, { t: 'Duplicar', icono: 'copiar', no, hacer: () => duplicar(x.id) }, { t: 'Añadir uno detrás', icono: 'mas', no, hacer: () => insertar(x.acto, x.id) }, { t: 'Quitar', icono: 'borrar', no: no || p.planos.length < 2, peligro: true, hacer: () => quitar(x.id) }]} /></div>}</li>;
}
export function EstacionGuion() {
  const p = proyecto.value, o = obra.value, [acto, pregunta] = useState<number | null>(null), ls = p.luchadores;
  if (!ls) return <><Cab>{o ? 'La app inventa a los dos luchadores, el lugar y lo que pasa en cada acto.' : 'Todavía no hay guion.'}</Cab><Obra />{o ? null : <div class="fin"><Boton tono="principal" icono="libro" onClick={() => void fabricar({ desde: 'reparto' })}>Escribir la pelea</Boton></div>}</>;
  const vivos = enVivo.value, escrito = p.planos.length > 0;
  return <><Cab titulo={p.titulo || 'Guion'} acciones={escrito && !o ? <><Copiar texto={() => guionTexto(p)}>Copiar guion</Copiar><Boton icono="pelicula" onClick={() => irA(6)}>Abrir el montaje</Boton></> : null}>{p.sinopsis}</Cab><Obra />
    <section class="portadilla">{escrito && !o ? <Reproductor /> : null}<div class="lugar"><dl><div class="lado-a"><dt>{ls[0].nombre}</dt><dd>{mayus(ls[0].apodo)}. {ls[0].estilo}</dd></div><div class="lado-b"><dt>{ls[1].nombre}</dt><dd>{mayus(ls[1].apodo)}. {ls[1].estilo}</dd></div>{p.escenario ? <div><dt>{p.escenario.nombre}</dt><dd>{p.escenario.descripcion}</dd></div> : null}</dl></div></section>
    {p.actos.map((a, i) => { const base = p.planos.filter((x) => x.acto === i), l = o?.fase === 'actos' && o.acto === i ? [...(vivos.length ? vivos : [])] : base, desde = p.planos.filter((x) => x.acto < i).length, va = o?.fase === 'actos' && o.acto === i, t = l.reduce((s, x) => s + x.dur, 0);
      return <section class="acto" key={i} aria-labelledby={`acto-${i}`}><header><div><h2 id={`acto-${i}`}>{`Acto ${i + 1}`}</h2><p>{a}</p></div><small>{l.length ? `${plural(l.length, 'plano', 'planos')}, ${segundos(t / FPS)}` : va ? 'Escribiendo' : 'Sin escribir'}</small></header>
        {l.length ? <ol class="planos">{l.map((x, j) => <Fila key={x.id} p={p} x={x} i={desde + j} vivo={!!va} />)}</ol> : null}{va ? <p class="cargando"><span class="giro" aria-hidden="true" />{vivos.length ? 'Sigue escribiendo' : 'Pensando los planos'}</p> : null}
        {!o && escrito ? <div class="acciones"><Boton chico icono="mas" onClick={() => insertar(i, null)}>Añadir plano</Boton><Boton chico icono="repetir" onClick={() => (l.some((x) => x.imagen || x.video) ? pregunta(i) : void reescribirActo(i))}>Reescribir este acto</Boton></div> : null}</section>; })}
    {escrito && !o ? <Siguiente nota="Primero se fija el aspecto de los dos, para que salgan iguales en todos los dibujos." /> : null}
    {abierto.value?.como === 'guion' ? <EditorPlano key={abierto.value.id} id={abierto.value.id} /> : null}
    {acto !== null ? <Confirmar titulo={`Reescribir el acto ${acto + 1}`} texto="Sus planos se escriben de nuevo y las imágenes y videos que tenían dejan de verse. Puedes volver atrás con Deshacer." si="Reescribir" alNo={() => pregunta(null)} alSi={() => { const i = acto; pregunta(null); void reescribirActo(i); }} /> : null}</>;
}

/** Al cambiar la acción se ajustan el momento del golpe y nada más. */
export function EditorPlano({ id }: { id: string }) {
  const p = proyecto.value, x = plano(id), i = p.planos.findIndex((y) => y.id === id), [pide, pon] = useState(''), [va, trabaja] = useState(false), [error, falla] = useState(''), c = useRef<AbortController | null>(null), cierra = () => { c.current?.abort(); abierto.value = null; };
  if (!x) return null; const ed = (fn: (y: Plano) => void, j: string) => editarPlano(id, fn, `${id}-${j}`), pasa = (d: number) => { const y = p.planos[i + d]; if (y) abierto.value = { id: y.id, como: 'guion' }; };
  const cambia = async () => { if (!pide.trim() || va) return; const k = (c.current = new AbortController()); trabaja(true); falla(''); try { const n = await cambiarPlano(p, x, pide, { senal: k.signal }); editarPlano(id, (y) => { const { imagenes, videos, imagen, video, tarea } = y; Object.assign(y, n, { imagenes, videos }); if (imagen) y.imagen = imagen; if (video) y.video = video; if (tarea) y.tarea = tarea; else delete y.tarea; }); pon(''); } catch (e) { if (!esCancelado(e)) falla(fallo(e, 'claude').texto); } finally { trabaja(false); } };
  return <Dialogo titulo={`Plano ${i + 1}`} alCerrar={cierra} clase="editor" pie={<><Boton icono="antes" disabled={i <= 0} onClick={() => pasa(-1)}>Anterior</Boton><Boton icono="despues" disabled={i >= p.planos.length - 1} onClick={() => pasa(1)}>Siguiente</Boton><Boton tono="principal" onClick={cierra}>Hecho</Boton></>}>
    <div class="cara"><Boceto p={p} x={x} prioridad={2} />{hayClaude() ? <form class="pedir" onSubmit={(e) => { e.preventDefault(); void cambia(); }}><Campo titulo="Pide un cambio a Claude" pista="Que lo esquive y responda con una patada" lineas={2} max={500} valor={pide} al={pon} /><Boton type="submit" icono="lapiz" ocupado={va} disabled={!pide.trim() && !va} onClick={(e) => { if (va) { e.preventDefault(); c.current?.abort(); } }}>{va ? 'Detener' : 'Cambiar'}</Boton>{error ? <p class="falta" role="alert">{error}</p> : null}</form> : null}</div>
    <div class="dos"><Campo titulo="Título" valor={x.titulo} max={60} al={(v) => ed((y) => { y.titulo = v; }, 't')} />
      <Lista titulo="Quién lleva la acción" valor={x.quien} op={{ A: corto(p, 'A'), B: corto(p, 'B') }} al={(v) => ed((y) => { y.quien = v; }, 'q')} />
      <Lista titulo="Acción" valor={x.accion} op={ACCION} al={(v) => ed((y) => { y.accion = v; const g = GOLPE_EN[v]; y.golpe = g === undefined || g < 0 ? -1 : Math.min(y.dur - 1, Math.round(g * y.dur)); }, 'a')} />
      <Lista titulo="Encuadre" valor={x.encuadre} op={ENCUADRES.map((k) => [k, ENCUADRE[k]] as const)} al={(v) => ed((y) => { y.encuadre = v; }, 'e')} />
      <Lista titulo="Cámara" valor={x.camara} op={CAMARAS.map((k) => [k, CAMARA[k]] as const)} al={(v) => ed((y) => { y.camara = v; }, 'c')} />
      <Lista titulo="Color" valor={x.tono ?? 'normal'} op={TONOS.map((k) => [k, TONO[k]] as const)} al={(v) => ed((y) => { if (v === 'normal') delete y.tono; else y.tono = v; }, 'to')} />
      <Campo titulo="Sonido escrito" pista="¡ZDUM!" valor={x.onoma ?? ''} max={18} al={(v) => ed((y) => { if (v) y.onoma = v; else delete y.onoma; }, 'o')} />
      <Duracion x={x} ed={ed} /></div>
    <Campo titulo="Qué pasa" lineas={2} valor={x.descripcion} max={400} al={(v) => ed((y) => { y.descripcion = v; }, 'd')} />
    <div class="habla"><Lista titulo="Quién habla" valor={x.dialogo?.quien ?? 'nadie'} op={{ nadie: 'Nadie', A: corto(p, 'A'), B: corto(p, 'B'), narrador: 'Narrador' }} al={(v) => ed((y) => { if (v === 'nadie') delete y.dialogo; else y.dialogo = { quien: v, texto: y.dialogo?.texto ?? '' }; }, 'h')} />{x.dialogo ? <Campo titulo="Lo que dice" valor={x.dialogo.texto} max={140} al={(v) => ed((y) => { if (y.dialogo) y.dialogo.texto = v; }, 'l')} /> : null}</div>
    <Varias titulo="Efectos (hasta 4)" valor={x.efectos} op={EFECTO} max={4} al={(v) => ed((y) => { y.efectos = v; }, 'ef')} /><Varias titulo="Sonidos (hasta 3)" valor={x.sonidos} op={SONIDO} max={3} al={(v) => ed((y) => { y.sonidos = v; }, 'so')} />
    <details><summary>Lo que se le pide al dibujante (en inglés)</summary><div class="dos"><Campo titulo="Dibujo" idioma="en" lineas={4} max={900} valor={x.imagenEn} al={(v) => ed((y) => { y.imagenEn = v; }, 'im')} /><Campo titulo="Movimiento" idioma="en" lineas={4} max={700} valor={x.videoEn} al={(v) => ed((y) => { y.videoEn = v; }, 'vi')} /></div></details>
  </Dialogo>;
}
/** Duración y fotograma del golpe. Se usan aquí y en el montaje. */
export function Duracion({ x, ed }: { x: Plano; ed: (fn: (y: Plano) => void, j: string) => void }) {
  return <><Deslizador titulo="Duración" valor={x.dur} min={DUR_MIN} max={Math.max(144, Math.min(DUR_MAX, x.dur))} ver={(v) => `${segundos(v / FPS)}, ${v} fotogramas`} al={(v) => ed((y) => { const k = v / y.dur; if (y.golpe >= 0) y.golpe = Math.min(v - 1, Math.round(y.golpe * k)); y.dur = v; for (const m of [y.marcas, y.trazos]) for (const f of Object.keys(m)) if (Number(f) >= v) delete m[f]; }, 'dur')} />
    {x.golpe >= 0 ? <Deslizador titulo="Momento del golpe" valor={x.golpe + 1} min={1} max={x.dur} ver={(v) => `Fotograma ${v}`} al={(v) => ed((y) => { y.golpe = v - 1; }, 'gol')} /> : null}</>;
}
