// Motor Kling. Los modelos, ajustes y casillas se leen siempre de la cuenta: nada está escrito a mano.
import { errorPropio } from '../nucleo/plataforma';
import { lista, obj } from '../nucleo/validar';
import { datos, elegir, llamar, servidores, textoDe } from './conector';

export interface Argumento { name: string; required: boolean; def?: string; valores?: string[] }
export interface Casilla { name: string; required: boolean }
export interface Modelo { model: string; alias: string; que: string; args: Argumento[]; casillas: Casilla[]; tope?: number }
export type Herramienta = 'text_to_image' | 'image_to_image' | 'text_to_video' | 'image_to_video' | 'omni_ref_video';
export interface Cuenta { servidor: string; modelos: Partial<Record<Herramienta, Modelo[]>>; membresia: string; creditos: number | null }
export interface Obra { tipo: 'imagen' | 'video'; url: string; portada?: string }
export interface Estado { fase: 'espera' | 'lista' | 'fallo' | 'rara'; obras: Obra[]; mensaje: string; creditos?: number }

const T: Herramienta[] = ['text_to_image', 'image_to_image', 'text_to_video', 'image_to_video', 'omni_ref_video'];
const cadena = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : '');
/** Lee un campo sin importar si viene en camelCase o snake_case. */
const campo = (o: Record<string, unknown>, k: string): unknown => o[k] ?? o[k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase())];

/** Cuántas imágenes caben juntas. Kling lo dice con un número, un objeto o reglas según lo que se envía. */
function leerTope(x: Record<string, unknown>): number {
  const c = campo(x, 'combinedItemCap'), uno = (v: unknown): number => { const o = obj(v), n = Number(typeof v === 'object' ? campo(o, 'maxItems') : v); return n > 0 ? n : Infinity; };
  // De las reglas con condición solo cuentan las que se cumplen al enviar imágenes y ningún video.
  const reglas = lista(campo(x, 'combinedItemCaps')).map(obj).filter((o) => { const con = lista(campo(o, 'whenAnyInputPrefixes')).map(cadena); return !con.length || con.some((p) => /image|input/i.test(p)); });
  return Math.min(uno(c), ...reglas.map(uno));
}
export function leerModelos(v: unknown): Cuenta['modelos'] {
  const m = obj(campo(obj(v), 'availableModels')), r: Cuenta['modelos'] = {};
  for (const t of T) {
    const l = lista(m[t]).map(obj).map((x): Modelo => {
      const tope = leerTope(x);
      return {
        model: cadena(x.model), alias: cadena(x.alias) || cadena(x.model), que: cadena(x.description),
        args: lista(x.arguments).map(obj).map((a) => { const d = cadena(a.default), vs = lista(campo(a, 'allowedValues')).map(cadena).filter(Boolean); return { name: cadena(a.name), required: a.required === true, ...(d ? { def: d } : {}), ...(vs.length ? { valores: vs } : {}) }; }).filter((a) => a.name),
        casillas: lista(x.inputs).map(obj).map((i) => ({ name: cadena(i.name), required: i.required === true })).filter((i) => i.name), ...(Number.isFinite(tope) ? { tope } : {}),
      };
    }).filter((x) => x.model);
    if (l.length) r[t] = l;
  }
  return r;
}
export async function buscar(): Promise<{ servidor: string; estado: 'lista' | 'caducada' } | null> {
  const s = elegir((await servidores()).filter((x) => x.tools.some((t) => t.name === 'who_am_i' || t.name === 'query_tasks') || !x.tools.length), /kling/i);
  return s ? { servidor: s.server, estado: s.authStatus === 'needs_reauth' ? 'caducada' : 'lista' } : null;
}
export async function abrirCuenta(servidor: string): Promise<Cuenta> {
  const modelos = leerModelos(datos(await llamar(servidor, 'who_am_i', {})));
  if (!Object.keys(modelos).length) throw errorPropio('Kling respondió, pero no dijo qué modelos tienes. Prueba a conectarlo otra vez.', 'sin_modelos');
  const s = await saldo(servidor).catch(() => null);
  return { servidor, modelos, membresia: s?.membresia ?? '', creditos: s?.creditos ?? null };
}
export async function saldo(servidor: string): Promise<{ creditos: number | null; membresia: string }> {
  const d = datos(await llamar(servidor, 'query_membership_and_credits', {})), c = Number(campo(d, 'availableRemainCredits'));
  return { creditos: Number.isFinite(c) ? c : null, membresia: cadena(campo(d, 'membershipType')) };
}

// ---------- ajustes ----------
export interface Deseos { prompt: string; formato: string; segundos?: number; calidad?: string; sonido?: boolean }
const num = (s: string): number => parseFloat(s.replace(/[^\d.]/g, ''));
/** El valor permitido más cercano por arriba (mejor que sobre a que falte). */
export const cercano = (valores: readonly string[], n: number): string => { const o = [...valores].filter((v) => Number.isFinite(num(v))).sort((a, b) => num(a) - num(b)); return o.find((v) => num(v) >= n) ?? o[o.length - 1] ?? String(n); };
// Ojo: «duration» lleva dentro «ratio», así que la duración se mira siempre antes que el formato.
export const esDur = (n: string): boolean => /duration|seconds/i.test(n), esFormato = (n: string): boolean => !esDur(n) && /aspect|ratio/i.test(n), esCalidad = (n: string): boolean => /resolution|quality|^mode$/i.test(n), esSonido = (n: string): boolean => /audio|sound/i.test(n) && !/keep|original/i.test(n);
const esCuantas = (n: string): boolean => /count|^n$|number/i.test(n);
export const calidades = (m: Modelo): string[] => m.args.find((a) => esCalidad(a.name))?.valores ?? [];
/** Los segundos que admite un modelo, de menos a más. Vacío si acepta cualquiera. */
export const duraciones = (m: Modelo): number[] => (m.args.find((a) => esDur(a.name))?.valores ?? []).map(num).filter((n) => n > 0).sort((a, b) => a - b);
/** La calidad que se pedirá de verdad: la elegida si existe; si no, la que trae el modelo. */
export const calidadDe = (m: Modelo, elegida: string): string => { const a = m.args.find((x) => esCalidad(x.name)); return !a ? '' : elegida && (!a.valores || a.valores.includes(elegida)) ? elegida : a.def ?? (a.required ? a.valores?.[0] ?? '' : ''); };
/** Rellena los ajustes del modelo con lo que necesita el plano. Lo que no entiende lo deja como diga Kling. */
export function rellenar(m: Modelo, d: Deseos): { name: string; value: string }[] {
  const r: { name: string; value: string }[] = [];
  for (const a of m.args) {
    let v: string | undefined; const vs = a.valores;
    if (a.name === 'prompt') v = d.prompt;
    else if (esDur(a.name)) v = d.segundos === undefined ? a.def : vs ? cercano(vs, d.segundos) : String(Math.max(3, Math.round(d.segundos)));
    else if (esFormato(a.name)) v = !vs || vs.includes(d.formato) ? d.formato : vs.includes('auto') ? 'auto' : a.def;
    else if (esCalidad(a.name)) v = calidadDe(m, d.calidad ?? '');
    else if (esSonido(a.name) && d.sonido !== undefined) { const q = vs?.find((x) => (d.sonido ? /^(true|on|yes)$/i : /^(false|off|no)$/i).test(x)); v = vs ? q ?? a.def : String(d.sonido); }
    else if (esCuantas(a.name)) v = vs && !vs.includes('1') ? a.def : '1';
    else v = a.def;
    if (v === undefined && a.required) v = vs?.[0];
    if (v !== undefined && v !== '') r.push({ name: a.name, value: v });
  }
  if (!r.some((x) => x.name === 'prompt')) r.unshift({ name: 'prompt', value: d.prompt });
  return r;
}
export const casillaPrimera = (m: Modelo): string | null => (m.casillas.find((c) => /^first/i.test(c.name)) ?? m.casillas.find((c) => /image|input/i.test(c.name) && !/tail|last|end/i.test(c.name)))?.name ?? null;
export const casillaUltima = (m: Modelo): string | null => m.casillas.find((c) => /tail|last|end_/i.test(c.name))?.name ?? null;
/** Casillas de imagen de referencia, en orden. */
export const casillasRef = (m: Modelo): string[] => m.casillas.filter((c) => /image|input|ref/i.test(c.name) && !/first|tail|last|mask|video|audio/i.test(c.name)).map((c) => c.name).sort((a, b) => num(a || '0') - num(b || '0') || a.localeCompare(b));

export interface Envio { herramienta: Herramienta; modelo: Modelo; argumentos: { name: string; value: string }[]; entradas: { name: string; inputType: 'URL'; url: string }[] }
export function prepararImagen(c: Cuenta, d: Deseos, refs: string[], preferido?: string): Envio {
  const con = refs.length > 0 && !!c.modelos.image_to_image?.some((m) => casillasRef(m).length), h: Herramienta = con ? 'image_to_image' : 'text_to_image', l = c.modelos[h] ?? c.modelos.text_to_image ?? [];
  const m = l.find((x) => x.model === preferido) ?? l[0]; if (!m) throw errorPropio('Tu cuenta de Kling no ofrece un modelo de imágenes.', 'sin_modelos');
  const cs = con ? casillasRef(m).slice(0, m.tope ?? 99) : [];
  return { herramienta: con ? h : 'text_to_image', modelo: m, argumentos: rellenar(m, d), entradas: refs.slice(0, cs.length).map((url, i) => ({ name: cs[i]!, inputType: 'URL', url })) };
}
export function prepararVideo(c: Cuenta, d: Deseos, primera: string | null, ultima: string | null, preferido?: string): Envio {
  const h: Herramienta = primera ? 'image_to_video' : 'text_to_video', l = c.modelos[h] ?? [], m = l.find((x) => x.model === preferido) ?? l[0];
  if (!m) throw errorPropio(primera ? 'Tu cuenta de Kling no ofrece pasar imágenes a video.' : 'Tu cuenta de Kling no ofrece crear videos desde texto.', 'sin_modelos');
  const en: Envio['entradas'] = [], a = casillaPrimera(m), z = casillaUltima(m);
  if (primera) { if (!a) throw errorPropio(`El modelo ${m.alias} no acepta una imagen de inicio. Elige otro.`, 'sin_casilla'); en.push({ name: a, inputType: 'URL', url: primera }); }
  if (ultima && z) en.push({ name: z, inputType: 'URL', url: ultima });
  const argumentos = rellenar(m, d);
  // Con imagen de inicio el formato lo marca la imagen; si el modelo lo permite se deja en automático.
  const f = m.args.find((x) => esFormato(x.name)); if (primera && f?.valores?.includes('auto')) { const q = argumentos.find((x) => x.name === f.name); if (q) q.value = 'auto'; }
  return { herramienta: h, modelo: m, argumentos, entradas: en };
}
/** Envía UNA generación. Gasta créditos: solo se llama desde un botón. */
export async function enviar(servidor: string, e: Envio, senal?: AbortSignal): Promise<{ id: string; creditos?: number; mensaje: string }> {
  const r = await llamar(servidor, e.herramienta, { model: e.modelo.model, arguments: e.argumentos, ...(e.entradas.length ? { inputs: e.entradas } : {}) }, senal);
  const d = datos(r), id = cadena(campo(d, 'generationId')) || cadena(campo(d, 'taskId')), c = Number(campo(d, 'creditsConsumed'));
  return { id, mensaje: cadena(d.message) || textoDe(r).slice(0, 300), ...(Number.isFinite(c) && c > 0 ? { creditos: c } : {}) };
}
export function leerEstado(v: unknown): Estado {
  const d = obj(v), s = cadena(d.status).toLowerCase().replace(/[\s-]+/g, '_'), c = Number(campo(d, 'creditsConsumed'));
  const obras = lista(d.works).map(obj).map((w): Obra | null => {
    const url = cadena(campo(w, 'urlWithoutWatermark')) || cadena(w.url), tipo = /video/i.test(cadena(campo(w, 'contentType'))) || /\.mp4(\?|$)/i.test(url) ? 'video' : /audio/i.test(cadena(campo(w, 'contentType'))) ? null : 'imagen', p = cadena(campo(w, 'coverUrlWithoutWatermark')) || cadena(campo(w, 'coverUrl'));
    return tipo && url.startsWith('https://') ? { tipo, url, ...(p.startsWith('https://') ? { portada: p } : {}) } : null;
  }).filter((x): x is Obra => !!x);
  const fase: Estado['fase'] = /^(completed|partial_completed|succeed|succeeded|success)$/.test(s) ? 'lista' : /^(fail|failed|cancelled|canceled|error)$/.test(s) ? 'fallo' : /^(queuing|queued|running|submitted|processing|pending|waiting|in_progress)$/.test(s) ? 'espera' : 'rara';
  return { fase, obras, mensaje: cadena(d.message) || cadena(campo(d, 'errorMessage')) || cadena(d.error), ...(Number.isFinite(c) && c > 0 ? { creditos: c } : {}) };
}
export const consultar = async (servidor: string, id: string, senal?: AbortSignal): Promise<Estado> => leerEstado(datos(await llamar(servidor, 'query_tasks', { generationId: id }, senal)));
/** Kling ya no conoce ese trabajo: seguir preguntando no sirve. */
export const esPerdido = (m: string): boolean => /not found|verify the generation|no existe/i.test(m);
/** El plan no incluye esa opción. No se cobró y repetir no sirve. */
export const esDePlan = (m: string): boolean => /account tier|membership|not available for the current/i.test(m);
