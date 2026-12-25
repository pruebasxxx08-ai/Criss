// Estación 7: la película. Se ve, se retoca fotograma a fotograma y se saca en MP4.
import { effect, signal } from '@preact/signals';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { type Marca, type Plano, type Proyecto, FPS } from '../nucleo/tipos';
import { avisar, editar, editarPlano, proyecto } from '../nucleo/estado';
import { fallo } from '../nucleo/plataforma';
import { esCancelado, megas, nombreArchivo, plural, reloj, segundos } from '../nucleo/util';
import { type Pelicula, descargar, exportarFotogramas, exportarGIF, exportarMP4, exportarTodo, fotograma } from '../montaje/exportar';
import { type Fuente, type Tramo, largoDe, recursoDe, tramoEn, tramos } from '../montaje/linea';
import { trazar } from '../montaje/pintar';
import type { Visor } from '../montaje/visor';
import { Duracion, EditorPlano } from './guion';
import { Boceto, Foto } from './lienzos';
import { Boton, Campo, Deslizador, Icono, Interruptor, Lista, Opciones, Progreso, Varias } from './piezas';
import { Mando, Pantalla, alternar, useVisor } from './reproductor';
import { abierto, desdePlano, irA } from './ruta';
import { Cab } from './taller';
import { Tira, dibujoDe, quedan } from './tira';
import { CAMARA, EFECTO, MARCA, MUSICA, SONIDO } from './textos';

// ---------- línea de tiempo ----------
const anchoDe = (t: Tramo): number => Math.max(52, Math.round(t.largo * 2.1));
function Tiempo({ p, ts, f, v }: { p: Proyecto; ts: Tramo[]; f: number; v: Visor }) {
  const r = useRef<HTMLDivElement>(null), xs = useMemo(() => { let x = 0; return ts.map((t) => { const a = x; x += anchoDe(t) + 3; return a; }); }, [ts]), t = tramoEn(ts, f), pos = t ? xs[t.i]! + ((f - t.desde) / t.largo) * anchoDe(t) : 0, toca = v.tocando.value;
  useEffect(() => { const c = r.current; if (c && (pos < c.scrollLeft + 30 || pos > c.scrollLeft + c.clientWidth - 60)) c.scrollTo({ left: Math.max(0, pos - c.clientWidth * 0.3), behavior: toca ? 'auto' : 'smooth' }); }, [Math.round(pos / 8)]);
  return <div class="tiempo-linea" ref={r}><ol style={{ width: `${(xs[xs.length - 1] ?? 0) + (ts.length ? anchoDe(ts[ts.length - 1]!) : 0)}px` }}>{ts.map((q) => { const x = q.plano, re = recursoDe(x), im = re && [re, x.imagen].find((r) => r && (r.tipo === 'imagen' ? r.blob : r.portada)); return <li key={x.id} style={{ width: `${anchoDe(q)}px` }}><button type="button" class={`${q === t ? 'si' : ''} lado-${x.quien.toLowerCase()}`} aria-label={`Plano ${q.i + 1}: ${x.titulo}, ${segundos(q.largo / FPS)}`} aria-current={q === t ? 'true' : undefined} onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(), k = e.detail ? Math.max(0, Math.min(0.999, (e.clientX - b.left) / b.width)) : 0; v.ir(q.desde + Math.floor(k * q.largo)); }}>{im ? <Foto r={im} alt="" /> : <Boceto p={p} x={x} fijo />}<span>{q.i + 1}</span></button></li>; })}</ol><i class="aguja" style={{ transform: `translateX(${pos}px)` }} aria-hidden="true" /></div>;
}

// ---------- dibujar encima ----------
interface Lapiz { color: string; grosor: number; veces: number }
function Papel({ x, f, l, v }: { x: Plano; f: number; l: Lapiz; v: Visor }) {
  const r = useRef<HTMLCanvasElement>(null), q = useRef<number[] | null>(null), previo = x.trazos[f - 1];
  const pinta = () => { const c = r.current; if (!c) return; const b = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const g = c.getContext('2d')!; if (previo && !x.trazos[f]?.length) { g.globalAlpha = 0.28; for (const t of previo) trazar(g, c.width, c.height, t); g.globalAlpha = 1; } if (q.current) trazar(g, c.width, c.height, { color: l.color, grosor: l.grosor, puntos: q.current }); };
  useEffect(() => { pinta(); const o = new ResizeObserver(pinta); if (r.current) o.observe(r.current); return () => o.disconnect(); }, [f, previo, x.trazos[f], l]);
  const punto = (e: PointerEvent): [number, number] => { const b = r.current!.getBoundingClientRect(), n = (z: number) => Math.round(Math.max(0, Math.min(1, z)) * 1e4) / 1e4; return [n((e.clientX - b.left) / b.width), n((e.clientY - b.top) / b.height)]; };
  const fin = () => { const s = q.current; q.current = null; if (!s) return; editarPlano(x.id, (y) => { for (let i = 0; i < l.veces && f + i < y.dur; i++) (y.trazos[f + i] ??= []).push({ color: l.color, grosor: l.grosor, puntos: s }); }); pinta(); };
  return <canvas ref={r} class="papel" aria-label="Dibuja aquí sobre el fotograma" onPointerDown={(e) => { if (e.button) return; if (v.tocando.value) v.parar(); e.currentTarget.setPointerCapture(e.pointerId); q.current = punto(e); pinta(); }} onPointerMove={(e) => { const s = q.current; if (!s || s.length > 1200) return; for (const m of e.getCoalescedEvents?.() ?? [e]) { const [a, b] = punto(m), n = s.length; if (Math.hypot(a - s[n - 2]!, b - s[n - 1]!) > 0.0025) s.push(a, b); } pinta(); }} onPointerUp={fin} onPointerCancel={() => { q.current = null; pinta(); }} />;
}
function Mesa({ p, x, f, elige, dibuja, pon }: { p: Proyecto; x: Plano; f: number; elige: (f: number) => void; dibuja: boolean; pon: (s: boolean) => void }) {
  const m = x.marcas[f], marca = (q: Marca | 'nada') => editarPlano(x.id, (y) => { if (q === 'nada') delete y.marcas[f]; else if (q === 'quitar' && quedan(y).length < 2) avisar('El plano necesita al menos un fotograma.', 'mal'); else y.marcas[f] = q; });
  return <section class="mesa-fotogramas" aria-labelledby="fotogramas"><header><h2 id="fotogramas">Fotograma a fotograma</h2><p>{`Fotograma ${f + 1} de ${x.dur}`}</p></header>
    <Tira p={p} x={x} sel={f} al={elige} />
    <div class="retoques"><Opciones titulo="Qué pasa en este fotograma" valor={m ?? 'nada'} op={[{ v: 'nada' as const, t: 'Normal' }, ...(Object.keys(MARCA) as Marca[]).map((k) => ({ v: k, t: MARCA[k].nombre, que: MARCA[k].que }))]} al={marca} />
      <Interruptor titulo="Dibujar encima" que="Con el dedo o el ratón, sobre la pantalla" valor={dibuja} al={pon} /></div>
  </section>;
}
/** Lápices y goma, pegados a la pantalla mientras se dibuja. */
function Lapicero({ p, x, f, l, lapiz, deja }: { p: Proyecto; x: Plano; f: number; l: Lapiz; lapiz: (l: Lapiz) => void; deja: () => void }) {
  const d = dibujoDe(x, f), tr = x.trazos[d]?.length ?? 0, [ca, cb] = (p.luchadores ?? []).map((q) => q.aspecto.aura), tintas = [['#15121c', 'Tinta'], ['#ffffff', 'Blanco'], [ca ?? '#4fc3ff', 'Energía del primero'], [cb ?? '#ff7a3a', 'Energía del segundo'], ['#e5281f', 'Rojo']] as const;
  return <section class="lapicero" aria-label="Lápices"><fieldset class="tintas"><legend>Color</legend><div>{tintas.map(([c, n]) => <label key={c} class={l.color === c ? 'si' : ''} style={{ background: c }}><input type="radio" name="tinta" checked={l.color === c} onChange={() => lapiz({ ...l, color: c })} /><span class="oculto">{n}</span></label>)}<label class={`otra${tintas.some(([c]) => c === l.color) ? '' : ' si'}`}><input type="color" value={l.color} onInput={(e) => lapiz({ ...l, color: e.currentTarget.value })} /><span class="oculto">Otro color</span></label></div></fieldset>
          <Opciones titulo="Grosor" valor={l.grosor} op={[{ v: 0.003, t: 'Fino' }, { v: 0.008, t: 'Medio' }, { v: 0.022, t: 'Grueso' }]} al={(g) => lapiz({ ...l, grosor: g })} /><Opciones titulo="El trazo dura" valor={l.veces} op={[{ v: 1, t: '1' }, { v: 2, t: '2' }, { v: 4, t: '4' }]} al={(n) => lapiz({ ...l, veces: n })} />
    <div class="acciones">{tr ? <><Boton chico icono="goma" onClick={() => editarPlano(x.id, (y) => { const a = y.trazos[d]; a?.pop(); if (!a?.length) delete y.trazos[d]; })}>Borrar el último trazo</Boton><Boton chico icono="borrar" onClick={() => editarPlano(x.id, (y) => { delete y.trazos[d]; })}>Borrar todos</Boton></> : null}<Boton chico icono="bien" onClick={deja}>Dejar de dibujar</Boton></div>
  </section>;
}

// ---------- paneles ----------
function PanelPlano({ x, i, total }: { x: Plano; i: number; total: number }) {
  const ed = (fn: (y: Plano) => void, j: string) => editarPlano(x.id, fn, `${x.id}-${j}`), v = x.video?.blob ? x.video : undefined, im = !!x.imagen?.blob, f: 'auto' | Fuente = x.fuente, vid = !!v && (f === 'video' || f === 'auto');
  const mueve = (d: number) => editar((p) => { const a = p.planos.findIndex((y) => y.id === x.id), y = p.planos[a + d]; if (!y) return; const acto = y.acto, [z] = p.planos.splice(a, 1); p.planos.splice(a + d, 0, z!); z!.acto = acto; });
  return <><h3>{`${i + 1}. ${x.titulo}`}</h3>
    {v || im ? <Opciones titulo="Se ve" valor={f} op={[{ v: 'auto' as const, t: 'Lo mejor que haya' }, ...(v ? [{ v: 'video' as const, t: 'Video' }] : []), ...(im ? [{ v: 'imagen' as const, t: 'Dibujo' }] : []), { v: 'boceto' as const, t: 'Boceto' }]} al={(q) => ed((y) => { y.fuente = q; }, 'fu')} /> : null}
    <Duracion x={x} ed={ed} />
    {vid && v ? <><Deslizador titulo="El clip empieza en" valor={Math.round(x.recorte * FPS)} min={0} max={Math.max(1, Math.round(((v.dur ?? 5) - 0.2) * FPS))} ver={(n) => segundos(n / FPS)} al={(n) => ed((y) => { y.recorte = n / FPS; }, 'rec')} /><Deslizador titulo="Velocidad" valor={x.velocidad} min={0.25} max={3} paso={0.05} ver={(n) => `${n.toFixed(2).replace('.', ',')} ×`} al={(n) => ed((y) => { y.velocidad = n; }, 'vel')} />{v.mudo ? null : <Deslizador titulo="Volumen del clip" valor={Math.round(x.volumen * 100)} min={0} max={150} paso={5} ver={(n) => `${n} %`} al={(n) => ed((y) => { y.volumen = n / 100; }, 'vol')} />}</> : null}
    <Lista titulo="Cámara" valor={x.camara} op={CAMARA} al={(q) => ed((y) => { y.camara = q; }, 'cam')} /><Campo titulo="Sonido escrito" pista="¡ZDUM!" valor={x.onoma ?? ''} max={18} al={(q) => ed((y) => { if (q) y.onoma = q; else delete y.onoma; }, 'ono')} />{x.dialogo ? <Campo titulo="Diálogo" valor={x.dialogo.texto} max={140} al={(q) => ed((y) => { if (y.dialogo) y.dialogo.texto = q; }, 'dia')} /> : null}
    <Varias titulo="Efectos (hasta 4)" valor={x.efectos} op={EFECTO} max={4} al={(q) => ed((y) => { y.efectos = q; }, 'efe')} /><Varias titulo="Sonidos (hasta 3)" valor={x.sonidos} op={SONIDO} max={3} al={(q) => ed((y) => { y.sonidos = q; }, 'son')} />
    <div class="acciones"><Boton chico icono="antes" disabled={i === 0} onClick={() => mueve(-1)}>Mover antes</Boton><Boton chico icono="despues" disabled={i >= total - 1} onClick={() => mueve(1)}>Mover después</Boton><Boton chico icono="lapiz" onClick={() => { abierto.value = { id: x.id, como: 'guion' }; }}>Editar todo</Boton></div></>;
}
function PanelPelicula({ p }: { p: Proyecto }) {
  const m = p.montaje, ed = (x: Partial<typeof m>, j: string) => editar((q) => { Object.assign(q.montaje, x); }, `m-${j}`), pc = (n: number) => `${n} %`;
  return <><fieldset class="musicas"><legend>Música</legend>{(Object.keys(MUSICA) as (keyof typeof MUSICA)[]).map((k) => <label key={k} class={m.musica === k ? 'si' : ''}><input type="radio" name="musica" checked={m.musica === k} onChange={() => ed({ musica: k }, 'mu')} /><b>{MUSICA[k].nombre}</b><small>{MUSICA[k].que}</small></label>)}</fieldset>
    {m.musica === 'ninguna' ? null : <Deslizador titulo="Volumen de la música" valor={Math.round(m.volMusica * 100)} min={0} max={100} paso={5} ver={pc} al={(n) => ed({ volMusica: n / 100 }, 'vm')} />}<Deslizador titulo="Volumen de los golpes" valor={Math.round(m.volEfectos * 100)} min={0} max={100} paso={5} ver={pc} al={(n) => ed({ volEfectos: n / 100 }, 've')} />{p.planos.some((x) => x.video?.blob && !x.video.mudo) ? <Deslizador titulo="Volumen de los clips" valor={Math.round(m.volClips * 100)} min={0} max={100} paso={5} ver={pc} al={(n) => ed({ volClips: n / 100 }, 'vc')} /> : null}
    <Interruptor titulo="Diálogos en pantalla" valor={m.subtitulos} al={(v) => ed({ subtitulos: v }, 's')} /><Interruptor titulo="Sonidos escritos" valor={m.onomatopeyas} al={(v) => ed({ onomatopeyas: v }, 'o')} /><Interruptor titulo="Título y nombres" valor={m.rotulos} al={(v) => ed({ rotulos: v }, 'r')} />{p.ajustes.formato === '16:9' ? <Interruptor titulo="Franjas de cine" valor={m.franjas} al={(v) => ed({ franjas: v }, 'f')} /> : null}
    <Opciones titulo="Dibujos por segundo en los bocetos" valor={m.cadencia} op={[{ v: 24, t: '24', que: 'Muy suave' }, { v: 12, t: '12', que: 'Como el anime' }, { v: 8, t: '8', que: 'Muy marcado' }]} al={(c) => ed({ cadencia: c as 24 | 12 | 8 }, 'c')} /></>;
}
type Trabajo = 'mp4' | 'gif' | 'fotos' | 'uno' | 'todo';
/** Lo último que se sacó. Se conserva al cambiar de pestaña. */
let ultimo: { firma: string; m: Pelicula; url: string } | null = null;
/** Lleva a la vista lo que acaba de salir. Si la pestaña no está abierta, lo dice con un aviso. */
function ensenar(texto: string): void {
  if (document.getElementById('ficha-sacar')?.getAttribute('aria-selected') !== 'true') { avisar(texto, 'bien'); return; }
  requestAnimationFrame(() => requestAnimationFrame(() => { const e = [...document.querySelectorAll('.montaje .hecho')].at(-1); e?.scrollIntoView({ block: 'nearest' }); e?.querySelector('button')?.scrollIntoView({ block: 'nearest' }); }));
}
/** El trabajo de salida vive fuera del panel: sigue aunque cambies de pestaña o de estación. */
const saliendo = signal<{ que: Trabajo; texto: string; k: number } | null>(null), queja = signal(''); let freno: AbortController | null = null;
const avisaSalida = (e: BeforeUnloadEvent): void => e.preventDefault();
effect(() => { if (saliendo.value) addEventListener('beforeunload', avisaSalida); else removeEventListener('beforeunload', avisaSalida); });
/** Un archivo ya hecho que espera a que se pulse Guardar. */
const listo = signal<{ b: Blob; a: string } | null>(null);
async function entrega(b: Blob, a: string): Promise<void> { queja.value = ''; const r = await descargar(b, a); if (r.bien) { listo.value = null; avisar(r.texto, 'bien'); } else { listo.value = { b, a }; queja.value = r.texto; } }
async function sacar(que: Trabajo, p: Proyecto, t: Tramo, f: number, corto: number, son: boolean): Promise<void> {
  if (saliendo.value) return; const k = (freno = new AbortController()), av = (texto: string, z: number) => { if (!k.signal.aborted) saliendo.value = { que, texto, k: z }; }, n = nombreArchivo(p.titulo || 'pelea'); queja.value = ''; if (que !== 'mp4') listo.value = null; av('Preparando', 0);
  try {
    if (que === 'mp4') { const m = await exportarMP4(p, corto, av, k.signal, son); if (ultimo) URL.revokeObjectURL(ultimo.url); ultimo = { firma: `${p.id}|${p.actualizado}`, m, url: URL.createObjectURL(m.blob) }; ensenar('Tu video está listo. Lo tienes en Montaje, pestaña Sacar.'); return; }
    const num = String(t.i + 1).padStart(2, '0'), [b, a] = que === 'gif' ? [await exportarGIF(p, t.plano, av, k.signal), `${n}-plano-${num}.gif`] : que === 'fotos' ? [await exportarFotogramas(p, t.plano, av, k.signal), `${n}-plano-${num}-fotogramas.zip`] : que === 'uno' ? [await fotograma(p, t, f - t.desde), `${n}-${String(f + 1).padStart(4, '0')}.png`] : [await exportarTodo(p, av, k.signal), `${n}.zip`];
    // El navegador solo deja guardar justo después de un toque: si el archivo tardó en hacerse, se queda aquí con su botón.
    if (navigator.userActivation && !navigator.userActivation.isActive) { listo.value = { b, a }; ensenar(`${a} está listo. Pulsa Guardar en Montaje, pestaña Sacar.`); } else await entrega(b, a);
  } catch (e) { if (!esCancelado(e)) queja.value = fallo(e, 'archivo').texto; } finally { saliendo.value = null; }
}
function PanelSacar({ p, t, f }: { p: Proyecto; t: Tramo; f: number }) {
  const [corto, mide] = useState(1080), [son, pon] = useState(true), va = saliendo.value, error = queja.value, n = nombreArchivo(p.titulo || 'pelea'), bocetos = tramos(p).filter((x) => x.fuente === 'boceto').length, puede = typeof VideoEncoder === 'function', hecho = ultimo?.firma.startsWith(p.id) ? ultimo : null, dura = largoDe(tramos(p)) / FPS;
  const saca = (que: Trabajo) => sacar(que, p, t, f, corto, son), falla = (x: string) => { queja.value = x; };
  return <>{puede ? null : <p class="falta" role="alert">Este navegador no puede crear videos. Abre la app en Chrome, Edge o Safari reciente. Los fotogramas sueltos sí funcionan.</p>}
    <Opciones titulo="Tamaño" valor={corto} op={[{ v: 720, t: '720p' }, { v: 1080, t: '1080p' }]} al={mide} /><Interruptor titulo="Con sonido" valor={son} al={pon} />
    {va ? <div class="obra"><div class="fila"><span class="giro" aria-hidden="true" /><p aria-live="off">{va.texto}</p><Boton chico onClick={() => freno?.abort()}>Cancelar</Boton></div><Progreso k={va.k} titulo="Avance de la exportación" />{va.que === 'mp4' ? <small>Deja esta pestaña abierta y a la vista hasta que termine.</small> : null}</div> : <Boton tono="principal" icono="pelicula" disabled={!puede} onClick={() => void saca('mp4')}>{`Crear el video de ${segundos(dura)}`}</Boton>}
    {bocetos && !va ? <p class="gris">{bocetos === p.planos.length ? 'Todos los planos están en boceto. Puedes sacarlo así o dibujarlos antes.' : `${plural(bocetos, 'plano sigue', 'planos siguen')} en boceto.`} <button type="button" class="enlace" onClick={() => irA(4)}>Ir a los dibujos</button></p> : null}
    {error ? <p class="falta" role="alert">{error}</p> : null}
    {hecho ? <div class="hecho"><video src={hecho.url} style={{ aspectRatio: `${hecho.m.ancho} / ${hecho.m.alto}` }} controls playsInline aria-label="Tu video terminado" /><p role="status">{`${hecho.m.ancho} × ${hecho.m.alto}, ${segundos(hecho.m.dur)}, ${megas(hecho.m.blob.size)}${hecho.m.sonido ? '' : ', sin sonido'}`}{hecho.firma === `${p.id}|${p.actualizado}` ? '' : '. Es de antes de tus últimos cambios.'}</p>{hecho.m.faltan.length ? <p class="falta">{`No pude abrir el archivo ${hecho.m.faltan.length === 1 ? 'del plano' : 'de los planos'} ${hecho.m.faltan.join(', ')}. Vuelve a subirlo si lo quieres en el video.`}</p> : null}<Boton tono="principal" icono="bajar" onClick={() => void descargar(hecho.m.blob, `${n}.mp4`).then((r) => { if (r.bien) avisar(r.texto, 'bien'); else falla(r.texto); })}>Guardar el MP4</Boton></div> : null}
    {listo.value && !va ? <div class="hecho"><p role="status">{`${listo.value.a}, ${megas(listo.value.b.size)}`}</p><Boton tono="principal" icono="bajar" onClick={() => { const q = listo.value; if (q) void entrega(q.b, q.a); }}>Guardar</Boton></div> : null}
    <h3>Otras salidas</h3><div class="salidas">{([['uno', 'imagen', 'Este fotograma', 'PNG a 1080'], ['gif', 'repetir', 'Este plano en GIF', 'Para mandarlo por mensaje'], ['fotos', 'pelicula', 'Los fotogramas de este plano', 'ZIP para retocarlos en otro programa'], ['todo', 'bajar', 'Toda la pelea', 'ZIP con guion, órdenes, dibujos y videos']] as const).map(([k, ic, a, b]) => <button key={k} type="button" disabled={!!va} onClick={() => void saca(k)}><Icono n={ic} /><span><b>{a}</b><small>{b}</small></span></button>)}</div></>;
}

// ---------- estación ----------
export function EstacionMontaje() {
  const p = proyecto.value, v = useVisor(), ts = useMemo(() => tramos(p), [p]), total = largoDe(ts), f = Math.min(v.cuadro.value, Math.max(0, total - 1)), t = tramoEn(ts, f), [ficha, ver] = useState<'plano' | 'pelicula' | 'sacar'>('plano'), [bucle, repite] = useState(false), [dibuja, pon] = useState(false), [l, lapiz] = useState<Lapiz>({ color: '#ffffff', grosor: 0.008, veces: 2 }), [aparte, separa] = useState<{ id: string; f: number } | null>(null), marco = useRef<HTMLDivElement>(null), toca = v.tocando.value;
  // Si vienes de traer algo del taller, la pantalla se abre justo ahí.
  useEffect(() => { const q = desdePlano.value && ts.find((x) => x.plano.id === desdePlano.value); desdePlano.value = ''; if (q) v.ir(q.desde); }, [desdePlano.value]);
  const reales = t ? quedan(t.plano) : [], local = t ? (aparte && aparte.id === t.plano.id && !toca ? aparte.f : reales[Math.min(reales.length - 1, f - t.desde)] ?? 0) : 0;
  const elige = (n: number) => { if (!t) return; if (v.tocando.value) v.parar(); const k = reales.indexOf(n); if (k >= 0) { separa(null); v.ir(t.desde + k); } else { separa({ id: t.plano.id, f: n }); v.ir(t.desde + Math.max(0, reales.filter((q) => q < n).length - 1)); } };
  const salta = (d: number) => { if (!t) return; separa(null); const n = ts[t.i + d]; if (d < 0 && f - t.desde > 6) v.ir(t.desde); else if (n) v.ir(n.desde); else if (d > 0) v.ir(total - 1); else v.ir(0); }, paso = (d: number) => { separa(null); v.paso(d); }, rango = (): [number, number] | null => (bucle && t ? [t.desde, t.desde + t.largo] : null), dale = () => { separa(null); alternar(v, rango(), bucle); };
  const teclas = useRef({ paso, salta, dale }); teclas.current = { paso, salta, dale };
  useEffect(() => { const k = (e: KeyboardEvent) => { const q = e.target as HTMLElement; if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || q.closest('select,textarea,input:not([type=range])')) return; const barra = !!q.closest('input'); if (barra && e.key !== ' ') return; if (e.key === ' ' && !q.closest('button,a,summary')) { e.preventDefault(); teclas.current.dale(); } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const d = e.key === 'ArrowRight' ? 1 : -1; if (e.shiftKey) teclas.current.salta(d); else teclas.current.paso(d); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  useEffect(() => { if (toca) { pon(false); separa(null); } }, [toca]);
  if (!t) return <Cab>Todavía no hay planos que montar.</Cab>;
  const x = t.plano, llena = () => { const m = marco.current; if (document.fullscreenElement) void document.exitFullscreen(); else void m?.requestFullscreen?.().catch(() => avisar('Aquí no se puede poner a pantalla completa.', 'mal')); };
  return <div class="montaje"><Cab titulo={p.titulo || 'Montaje'} acciones={ficha === 'sacar' ? null : <Boton tono="principal" icono="bajar" onClick={() => { ver('sacar'); requestAnimationFrame(() => document.getElementById('ficha-sacar')?.scrollIntoView({ block: 'nearest' })); }}>{saliendo.value ? `Creando, ${Math.round(saliendo.value.k * 100)} %` : 'Sacar el video'}</Boton>}>{`${plural(ts.length, 'plano', 'planos')}, ${segundos(total / FPS)}, ${total.toLocaleString('es')} fotogramas.`}</Cab>
    <div class={`sala ${p.ajustes.formato === '9:16' ? 'alta' : ''}`}><div class="principal-sala">
      <div class="marco" ref={marco}><Pantalla v={v} encima={dibuja ? <Papel x={x} f={dibujoDe(x, local)} l={l} v={v} /> : undefined} /></div>
      {dibuja ? <Lapicero p={p} x={x} f={local} l={l} lapiz={lapiz} deja={() => pon(false)} /> : null}
      <Mando v={v}><Boton solo="Pantalla completa" tono="suave" icono="ampliar" onClick={llena} /></Mando>
      <div class="pasos-mando"><Boton solo="Plano anterior" tono="suave" icono="inicio" onClick={() => salta(-1)} /><Boton solo="Fotograma anterior" tono="suave" icono="antes" onClick={() => paso(-1)} /><p><b>{`Plano ${t.i + 1}`}</b><small>{`${reloj(f - t.desde)} de ${reloj(t.largo)}`}</small></p><Boton solo="Fotograma siguiente" tono="suave" icono="despues" onClick={() => paso(1)} /><Boton solo="Plano siguiente" tono="suave" icono="fin" onClick={() => salta(1)} /><Interruptor titulo="Repetir este plano" valor={bucle} al={(s) => { repite(s); if (v.tocando.value) v.parar(); }} /></div>
      <Tiempo p={p} ts={ts} f={f} v={v} /><Mesa p={p} x={x} f={local} elige={elige} dibuja={dibuja} pon={(s) => { if (s && v.tocando.value) v.parar(); pon(s); if (s) requestAnimationFrame(() => marco.current?.scrollIntoView({ block: 'start' })); }} /></div>
      <aside class="lateral"><div role="tablist" aria-label="Qué quieres ajustar" onKeyDown={(e) => { const o = ['plano', 'pelicula', 'sacar'] as const, d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); const n = o[(o.indexOf(ficha) + d + 3) % 3]!; ver(n); document.getElementById(`ficha-${n}`)?.focus(); }}>{([['plano', 'Plano'], ['pelicula', 'Película'], ['sacar', 'Sacar']] as const).map(([k, n]) => <button key={k} type="button" role="tab" id={`ficha-${k}`} aria-selected={ficha === k} aria-controls="panel-montaje" tabIndex={ficha === k ? 0 : -1} onClick={() => ver(k)}>{n}</button>)}</div>
        <div id="panel-montaje" role="tabpanel" aria-labelledby={`ficha-${ficha}`} class="panel">{ficha === 'plano' ? <PanelPlano key={x.id} x={x} i={t.i} total={ts.length} /> : ficha === 'pelicula' ? <PanelPelicula p={p} /> : <PanelSacar p={p} t={t} f={f} />}</div></aside></div>
    {abierto.value?.como === 'guion' ? <EditorPlano key={abierto.value.id} id={abierto.value.id} /> : null}</div>;
}
