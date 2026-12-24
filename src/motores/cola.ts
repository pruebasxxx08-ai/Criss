// La cola de la fábrica: pide dibujos y videos a Kling, espera, los trae y los coloca en su plano.
// Reglas: cada envío sale de un botón, nunca se repite solo y siempre queda anotado antes de gastar.
import { effect, signal } from '@preact/signals';
import { type Luchador, type Plano, type Proyecto, type Recurso, type TareaGen, FPS } from '../nucleo/tipos';
import { type Ref, enPantalla, ordenFicha, ordenImagen, ordenVideo } from '../ia/dibujante';
import { errorPropio, fallo } from '../nucleo/plataforma';
import { avisar, editar, editarLuchador, editarPlano, guardarYa, plano, proyecto } from '../nucleo/estado';
import { guardarAjustes, guardarArchivo, leerAjustes, leerArchivo } from '../nucleo/almacen';
import { numero, uid } from '../nucleo/util';
import { obj } from '../nucleo/validar';
import { dibujosAClip } from '../montaje/codec';
import { fotoBoceto, fotoFicha } from '../montaje/bocetos';
import { alojar, buscarAlojador, hayAlojador } from './alojar';
import { noSeEnvio } from './conector';
import { type Cuenta, type Envio, abrirCuenta, buscar, calidades, consultar, enviar, esDePlan, prepararImagen, prepararVideo, saldo } from './kling';
import { buscarPuente, hayPuente, traerImagen, traerVideo } from './puente';

export type FaseKling = 'mirando' | 'sin' | 'caducada' | 'detectada' | 'lista' | 'error';
export const kling = signal<{ fase: FaseKling; cuenta: Cuenta | null; texto: string }>({ fase: 'mirando', cuenta: null, texto: '' });
export const ayudas = signal({ puente: false, alojar: false });

// ---------- preferencias y precios ----------
export interface Gustos { imagen: string; video: string; calImagen: string; calVideo: string; sonido: boolean; guia: boolean; traer: boolean; /** Ya entraste antes: la app vuelve a entrar sola. */ entrar: boolean; precios: Record<string, number> }
export const gustos = signal<Gustos>({ imagen: '', video: '', calImagen: '', calVideo: '', sonido: true, guia: true, traer: true, entrar: false, precios: {} });
let leidos = false;
export async function cargarGustos(): Promise<void> {
  const o = await leerAjustes(), t = (k: string) => (typeof o[k] === 'string' ? (o[k] as string).slice(0, 80) : ''), pr: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj(o.precios))) { const n = numero(v, 0, 1e5, 0); if (n > 0) pr[k] = n; }
  gustos.value = { imagen: t('imagen'), video: t('video'), calImagen: t('calImagen'), calVideo: t('calVideo'), sonido: o.sonido !== false, guia: o.guia !== false, traer: o.traer !== false, entrar: o.entrar === true, precios: pr }; leidos = true;
}
export const cambiarGusto = (x: Partial<Gustos>): void => { gustos.value = { ...gustos.value, ...x }; };
let espGustos: ReturnType<typeof setTimeout> | null = null;
effect(() => { const g = gustos.value; if (!leidos) return; if (espGustos) clearTimeout(espGustos); espGustos = setTimeout(() => void guardarAjustes(g), 1200); });

// ---------- conexión ----------
let conectando: Promise<void> | null = null;
/** Mira si Kling está entre tus conectores. Con `entrar` abre la cuenta y lee modelos y créditos. */
export function conectarKling(entrar: boolean): Promise<void> {
  return (conectando ??= (async () => {
    try {
      const [s, p, a] = await Promise.all([buscar(), buscarPuente().catch(() => null), buscarAlojador().catch(() => null)]); ayudas.value = { puente: !!p, alojar: !!a };
      if (!s) { kling.value = { fase: 'sin', cuenta: null, texto: '' }; return; }
      if (s.estado === 'caducada') { kling.value = { fase: 'caducada', cuenta: null, texto: 'Tu sesión de Kling caducó.' }; return; }
      if (!entrar) { if (kling.value.fase !== 'lista') kling.value = { fase: 'detectada', cuenta: null, texto: '' }; return; }
      const cuenta = await abrirCuenta(s.servidor); kling.value = { fase: 'lista', cuenta, texto: '' }; if (!gustos.value.entrar) cambiarGusto({ entrar: true }); vigilar();
    } catch (e) { const f = fallo(e, 'conector', 'Kling'); kling.value = { fase: f.codigo === 'needs_reauth' ? 'caducada' : f.codigo === 'server_not_connected' || f.codigo === 'server_not_found' ? 'sin' : f.codigo === 'capability_disabled' ? 'sin' : 'error', cuenta: null, texto: f.texto }; }
  })().finally(() => { conectando = null; }));
}
export async function refrescarSaldo(): Promise<number | null> {
  const c = kling.value.cuenta; if (!c) return null; const s = await saldo(c.servidor);
  if (kling.value.cuenta === c) kling.value = { ...kling.value, cuenta: { ...c, creditos: s.creditos, membresia: s.membresia || c.membresia } }; return s.creditos;
}

// ---------- modelos elegidos ----------
export const modeloImagen = (c: Cuenta, conRef: boolean) => { const l = (conRef && c.modelos.image_to_image) || c.modelos.text_to_image || c.modelos.image_to_image || []; return l.find((m) => m.model === gustos.value.imagen) ?? l[0] ?? null; };
export const modeloVideo = (c: Cuenta) => { const l = c.modelos.image_to_video ?? c.modelos.text_to_video ?? []; return l.find((m) => m.model === gustos.value.video) ?? l[0] ?? null; };
const claveP = (que: string, modelo: string, cal: string, son: boolean) => [que, modelo, cal || '-', que === 'video' ? (son ? 'son' : 'mudo') : ''].join('|');
const calDe = (e: Envio) => e.argumentos.find((a) => /resolution|quality|^mode$/i.test(a.name))?.value ?? '';
/** Créditos que costó la última vez algo igual. Null si aún no se sabe. */
export function precio(que: 'imagen' | 'video', seg = 5): number | null {
  const c = kling.value.cuenta, g = gustos.value; if (!c) return null; const m = que === 'imagen' ? modeloImagen(c, true) : modeloVideo(c); if (!m) return null;
  const cal = (que === 'imagen' ? g.calImagen : g.calVideo) || m.args.find((a) => /resolution|quality|^mode$/i.test(a.name))?.def || '', v = g.precios[claveP(que, m.model, cal, g.sonido)]; return v === undefined ? null : Math.ceil(que === 'video' ? v * seg : v);
}

// ---------- tareas ----------
export type Destino = { en: 'plano'; id: string } | { en: 'ficha'; id: 'A' | 'B' };
const tareaDe = (d: Destino): TareaGen | undefined => (d.en === 'plano' ? plano(d.id)?.tarea : proyecto.value.luchadores?.[d.id === 'A' ? 0 : 1].tarea);
const poner = (d: Destino, t: TareaGen | null): void => { const f = (x: { tarea?: TareaGen }) => { if (t) x.tarea = t; else delete x.tarea; }; if (d.en === 'plano') editarPlano(d.id, f, false); else editarLuchador(d.id, f, false); };
export const quitarTarea = (d: Destino): void => poner(d, null);
export const activas = (p: Proyecto): { d: Destino; t: TareaGen }[] => [
  ...p.planos.filter((x) => x.tarea).map((x) => ({ d: { en: 'plano', id: x.id } as Destino, t: x.tarea! })),
  ...(p.luchadores ?? []).filter((l) => l.tarea).map((l) => ({ d: { en: 'ficha', id: l.lado } as Destino, t: l.tarea! })),
].filter((x) => x.t.estado !== 'error' && x.t.estado !== 'dudoso');

/** Enlace que Kling puede leer: el suyo (renovado si es viejo) o una copia temporal de tu archivo. */
export async function enlace(r: Recurso, senal?: AbortSignal): Promise<string> {
  const c = kling.value.cuenta;
  if (r.url && r.tarea && c) { if (Date.now() - r.creado < 3 * 3600_000) return r.url; try { const e = await consultar(c.servidor, r.tarea, senal), o = e.obras.find((x) => x.tipo === r.tipo); if (o) return o.url; } catch { /* prueba con la copia guardada */ } }
  if (r.blob && r.tipo === 'imagen' && hayAlojador()) return alojar(await leerArchivo(r.blob), senal);
  if (r.url) return r.url; throw errorPropio('Kling solo lee imágenes por enlace. Conecta Picsart para poder enviarle las tuyas.', 'sin_enlace');
}

let enviando: Promise<unknown> = Promise.resolve();
/** Un envío detrás de otro: así el coste de cada uno se puede medir bien. */
function mandar(d: Destino, para: 'imagen' | 'video', seg: number, armar: (c: Cuenta) => Promise<Envio>): Promise<void> {
  const paso = enviando.catch(() => undefined).then(async () => {
    const c = kling.value.cuenta; if (!c) throw errorPropio('Conecta primero tu cuenta de Kling.', 'sin_kling'); const ya = tareaDe(d); if (ya && ya.estado !== 'error' && ya.estado !== 'dudoso') throw errorPropio('Ese plano ya tiene un trabajo en marcha.', 'ocupado');
    const e = await armar(c), antes = await refrescarSaldo().catch(() => null); if (antes !== null && antes <= 0) throw errorPropio('No te quedan créditos en Kling.', 'sin_creditos');
    const cal = calDe(e), son = para === 'video' && e.argumentos.some((a) => /audio|sound/i.test(a.name) && /^(true|on|yes)$/i.test(a.value)) || (para === 'video' && gustos.value.sonido), aj = [cal, para === 'video' ? `${seg} s` : '', para === 'video' ? (son ? 'con sonido' : 'sin sonido') : ''].filter(Boolean).join(' · ');
    const base: TareaGen = { id: '', motor: 'kling', para, estado: 'enviando', desde: Date.now(), modelo: e.modelo.alias, ajustes: aj, ...(para === 'video' ? { dur: seg } : {}) };
    poner(d, base); await guardarYa();
    let r; try { r = await enviar(c.servidor, e); } catch (x) {
      const f = fallo(x, 'conector', 'Kling'), claro = f.codigo === 'tool_error' || noSeEnvio(x); poner(d, { ...base, estado: claro ? 'error' : 'dudoso', mensaje: claro ? (esDePlan(f.texto) ? 'Tu plan de Kling no incluye esta opción. Elige otra calidad o modelo; no se gastó nada.' : f.texto) : 'Kling no confirmó el envío. Mira en tu cuenta si se está haciendo antes de repetirlo.' }); await guardarYa();
      throw Object.assign(errorPropio(tareaDe(d)?.mensaje ?? f.texto, f.codigo), { corta: esDePlan(f.texto) || !claro || ['needs_reauth', 'server_not_connected', 'approval_required', 'consent_required', 'not_granted', 'not_in_manifest', 'rate_limited', 'blocked_by_policy'].includes(f.codigo) || /credit|balance|insufficient/i.test(f.texto) });
    }
    if (!r.id) { const plan = esDePlan(r.mensaje), m = r.mensaje.slice(0, 240); poner(d, { ...base, estado: plan ? 'error' : 'dudoso', mensaje: plan ? 'Tu plan de Kling no incluye esta opción. Elige otra calidad o modelo; no se gastó nada.' : `Kling respondió sin número de trabajo${m ? `: ${m}` : '.'} Míralo en tu cuenta antes de repetirlo.` }); await guardarYa(); throw Object.assign(errorPropio(tareaDe(d)!.mensaje!, 'sin_id'), { corta: true }); }
    poner(d, { ...base, id: r.id, estado: 'cola', ...(r.creditos ? { creditos: r.creditos } : {}) }); await guardarYa();
    const luego = await refrescarSaldo().catch(() => null), coste = r.creditos ?? (antes !== null && luego !== null && antes > luego ? antes - luego : 0);
    if (coste > 0) { const k = claveP(para, e.modelo.model, cal, son); cambiarGusto({ precios: { ...gustos.value.precios, [k]: para === 'video' ? coste / seg : coste } }); editar((p) => { p.gasto.push({ cuando: Date.now(), que: para, modelo: e.modelo.alias, ajustes: aj, creditos: coste }); }, false); const t = tareaDe(d); if (t) poner(d, { ...t, creditos: coste }); }
    vigilar();
  });
  enviando = paso; return paso;
}

// ---------- pedidos ----------
export const formatoDe = (p: Proyecto): string => p.ajustes.formato;
export async function pedirFicha(l: 'A' | 'B'): Promise<void> {
  await mandar({ en: 'ficha', id: l }, 'imagen', 0, async (c) => {
    const p = proyecto.value, x: Luchador = p.luchadores![l === 'A' ? 0 : 1], refs: string[] = [];
    if (gustos.value.guia && hayAlojador() && c.modelos.image_to_image) try { refs.push(await alojar(await fotoFicha(x))); } catch { /* sin guía también vale */ }
    return prepararImagen(c, { prompt: ordenFicha(p, x, refs.length > 0), formato: '16:9', ...(gustos.value.calImagen ? { calidad: gustos.value.calImagen } : {}) }, refs, gustos.value.imagen);
  });
}
/** Referencias de un plano: las fichas de quien sale y, si se puede, el boceto con la pose exacta. */
async function referencias(p: Proyecto, x: Plano): Promise<{ urls: string[]; papeles: Ref[] }> {
  const urls: string[] = [], papeles: Ref[] = [];
  for (const l of enPantalla(x)) { const f = p.luchadores![l === 'A' ? 0 : 1].ficha; if (f) try { urls.push(await enlace(f)); papeles.push(l); } catch { /* queda la descripción escrita */ } }
  if (gustos.value.guia && hayAlojador()) try { urls.push(await alojar(await fotoBoceto(p, x))); papeles.push('boceto'); } catch { /* el boceto es una ayuda, no un requisito */ }
  return { urls, papeles };
}
export async function pedirImagen(id: string): Promise<void> {
  await mandar({ en: 'plano', id }, 'imagen', 0, async (c) => {
    const p = proyecto.value, x = plano(id); if (!x) throw errorPropio('Ese plano ya no existe.', 'no_esta'); const r = c.modelos.image_to_image ? await referencias(p, x) : { urls: [], papeles: [] };
    const g = gustos.value, prueba = prepararImagen(c, { prompt: '', formato: formatoDe(p) }, r.urls, g.imagen), n = prueba.entradas.length;
    return prepararImagen(c, { prompt: ordenImagen(p, x, r.papeles.slice(0, n)), formato: formatoDe(p), ...(g.calImagen ? { calidad: g.calImagen } : {}) }, r.urls.slice(0, n), g.imagen);
  });
}
/** Segundos que se pedirán para un plano: los suyos o el mínimo del modelo. */
export function segundosClip(x: Plano, c: Cuenta | null): number {
  const s = Math.max(1, x.dur / FPS) * x.velocidad, m = c ? modeloVideo(c) : null, vs = (m?.args.find((a) => /duration|seconds/i.test(a.name))?.valores ?? []).map(Number).filter((n) => n > 0).sort((a, b) => a - b);
  return vs.length ? vs.find((v) => v >= s) ?? vs[vs.length - 1]! : Math.max(3, Math.ceil(s));
}
export async function pedirVideo(id: string): Promise<void> {
  const x0 = plano(id); if (!x0) return; const seg = segundosClip(x0, kling.value.cuenta);
  await mandar({ en: 'plano', id }, 'video', seg, async (c) => {
    const p = proyecto.value, x = plano(id); if (!x) throw errorPropio('Ese plano ya no existe.', 'no_esta'); if (!x.imagen) throw errorPropio('Primero hace falta el dibujo de este plano.', 'sin_imagen'); const g = gustos.value;
    return prepararVideo(c, { prompt: ordenVideo(p, x, seg, { sonido: g.sonido, final: false }), formato: formatoDe(p), segundos: seg, sonido: g.sonido, ...(g.calVideo ? { calidad: g.calVideo } : {}) }, await enlace(x.imagen), null, g.video);
  });
}

// ---------- tandas ----------
export const tanda = signal<{ que: 'imagen' | 'video'; total: number; van: number; parar: boolean } | null>(null);
export const pararTanda = (): void => { if (tanda.value) tanda.value = { ...tanda.value, parar: true }; };
export async function hacerTanda(que: 'imagen' | 'video', ids: string[]): Promise<void> {
  if (tanda.value || !ids.length) return; tanda.value = { que, total: ids.length, van: 0, parar: false }; let mal = 0;
  try {
    for (const id of ids) {
      while (!tanda.value?.parar && activas(proyecto.value).length >= 3) await new Promise((r) => setTimeout(r, 1200)); if (tanda.value?.parar) break;
      if (!plano(id)) continue;
      try { await (que === 'imagen' ? pedirImagen(id) : pedirVideo(id)); mal = 0; } catch (e) { const x = e as { corta?: boolean; code?: string }; mal++; if (x.corta || mal >= 2 || ['sin_creditos', 'sin_kling', 'sin_modelos'].includes(x.code ?? '')) { avisar(`Paré la tanda. ${fallo(e, 'conector', 'Kling').texto}`, 'mal'); break; } }
      if (tanda.value) tanda.value = { ...tanda.value, van: tanda.value.van + 1 };
    }
  } finally { tanda.value = null; }
}

// ---------- vigilancia ----------
let timer: ReturnType<typeof setTimeout> | null = null; const trayendo = new Set<string>(); let fallos = 0;
/** Pregunta por los trabajos pendientes de la pelea abierta. Se para sola cuando no queda ninguno. */
export function vigilar(ya = false): void {
  if (timer) { if (!ya) return; clearTimeout(timer); } const l = activas(proyecto.value).filter((x) => x.t.id); if (!l.length || !kling.value.cuenta) { timer = null; return; }
  const joven = l.some((x) => Date.now() - x.t.desde < 90_000); timer = setTimeout(() => { timer = null; void ronda().finally(() => vigilar()); }, ya ? 0 : Math.min(45_000, (joven ? 6000 : 10_000) * (1 + fallos)));
}
async function ronda(): Promise<void> {
  const c = kling.value.cuenta; if (!c) return;
  for (const { d, t } of activas(proyecto.value)) {
    if (!t.id || trayendo.has(t.id)) continue;
    try { const e = await consultar(c.servidor, t.id); fallos = 0; const hoy = tareaDe(d); if (hoy?.id !== t.id) continue;
      if (e.fase === 'lista') void recoger(d, t, e.obras); else if (e.fase === 'fallo') poner(d, { ...t, estado: 'error', mensaje: e.mensaje ? `Kling no pudo hacerlo: ${e.mensaje.slice(0, 240)}` : 'Kling no pudo hacerlo y no explicó por qué. Cambia la descripción o prueba otra vez.' }); else if (e.fase === 'rara') poner(d, { ...t, estado: 'dudoso', mensaje: `Kling dio un estado que no conozco${e.mensaje ? `: ${e.mensaje.slice(0, 160)}` : '.'}` }); else if (t.estado !== 'haciendo') poner(d, { ...t, estado: 'haciendo' });
    } catch (e) { fallos = Math.min(6, fallos + 1); const f = fallo(e, 'conector', 'Kling'); if (['needs_reauth', 'server_not_connected', 'not_in_manifest'].includes(f.codigo)) { kling.value = { fase: f.codigo === 'needs_reauth' ? 'caducada' : 'sin', cuenta: null, texto: f.texto }; return; } }
  }
}
const colocar = (d: Destino, r: Recurso): void => {
  const mete = (l: Recurso[]) => { const i = l.findIndex((x) => x.id === r.id); if (i >= 0) l[i] = r; else l.push(r); };
  if (d.en === 'ficha') editarLuchador(d.id, (x) => { mete(x.fichas); if (!x.ficha || x.ficha.id === r.id || x.ficha.creado <= r.creado) x.ficha = r; }, false);
  else editarPlano(d.id, (x) => { if (r.tipo === 'video') { mete(x.videos); if (!x.video || x.video.id === r.id || x.video.creado <= r.creado) { x.video = r; if (x.recorte && r.dur && x.recorte > r.dur) x.recorte = 0; } } else { mete(x.imagenes); if (!x.imagen || x.imagen.id === r.id || x.imagen.creado <= r.creado) { x.imagen = r; delete x.revision; } } }, false);
};
async function recoger(d: Destino, t: TareaGen, obras: { tipo: 'imagen' | 'video'; url: string; portada?: string }[]): Promise<void> {
  trayendo.add(t.id); const o = obras.find((x) => x.tipo === t.para) ?? obras[0];
  try {
    if (!o) { poner(d, { ...t, estado: 'error', mensaje: 'Kling terminó, pero no entregó ningún archivo.' }); return; }
    const antes = [...(d.en === 'plano' ? [...(plano(d.id)?.imagenes ?? []), ...(plano(d.id)?.videos ?? [])] : proyecto.value.luchadores?.[d.id === 'A' ? 0 : 1].fichas ?? [])].find((x) => x.tarea === t.id);
    let r: Recurso = antes ?? { id: uid('r'), tipo: o.tipo, origen: 'kling', url: o.url, tarea: t.id, creado: Date.now(), ...(t.modelo ? { nombre: [t.modelo, t.ajustes].filter(Boolean).join(' · ') } : {}), ...(o.tipo === 'video' && t.dur ? { dur: t.dur } : {}) }; r = { ...r, url: o.url }; colocar(d, r);
    if (hayPuente()) {
      poner(d, { ...t, estado: 'trayendo', mensaje: 'Trayendo el archivo a la app' });
      if (o.tipo === 'imagen') { const b = await traerImagen(o.url), im = await createImageBitmap(b); r = { ...r, blob: await guardarArchivo(b), ancho: im.width, alto: im.height }; im.close(); colocar(d, r); }
      else { if (o.portada && !r.portada) try { r = { ...r, portada: await guardarArchivo(await traerImagen(o.portada)) }; colocar(d, r); } catch { /* sin portada */ } if (gustos.value.traer) r = await traerClip(d, r, (m) => poner(d, { ...t, estado: 'trayendo', mensaje: m })); }
    }
    poner(d, null);
  } catch (e) { poner(d, null); avisar(`El archivo está listo en Kling, pero no pude traerlo. ${fallo(e, 'conector', 'Cardboard').texto} Ábrelo con su enlace y arrástralo a la app.`, 'mal'); }
  finally { trayendo.delete(t.id); }
}
/** Trae un clip dibujo a dibujo (12 por segundo) y lo guarda como video propio. Llega sin sonido. */
export async function traerClip(d: Destino, r: Recurso, decir: (m: string) => void): Promise<Recurso> {
  if (!r.url) throw errorPropio('Ese video no tiene enlace.', 'sin_enlace'); const dur = r.dur ?? 5; let ult = 0;
  const fotos = await traerVideo(r.url, dur, 12, (k, n) => { const ya = Date.now(); if (ya - ult > 700 || k === n) { ult = ya; decir(`Trayendo dibujos: ${k} de ${n}`); } }); decir('Montando el clip');
  const c = await dibujosAClip(fotos, 12), x: Recurso = { ...r, blob: await guardarArchivo(c.blob), mudo: true, ancho: c.ancho, alto: c.alto, dur: fotos.length / 12 }; if (!x.portada) x.portada = await guardarArchivo(fotos[Math.floor(fotos.length / 2)]!);
  colocar(d, x); return x;
}
export { calidades };
