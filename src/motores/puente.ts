// Puente de imágenes. La página no puede abrir enlaces de fuera, así que Cardboard baja el archivo
// y lo entrega dentro: una foto por imagen, o un fotograma cada vez si es un video. No gasta créditos.
import { errorPropio } from '../nucleo/plataforma';
import { lista, obj } from '../nucleo/validar';
import { base64ABlob, enParalelo, espera } from '../nucleo/util';
import { datos, elegir, imagenDe, llamar, servidores } from './conector';

const PROYECTO = 'Puente de imágenes (generador de peleas)', PARA = 'Bringing a generated anime frame into the editing page';
let servidor: string | null = null, proyecto: string | null = null; const medios = new Map<string, string>();
export const reiniciarPuente = (): void => { servidor = null; proyecto = null; medios.clear(); };

export async function buscarPuente(): Promise<string | null> {
  const s = elegir(await servidores(), /^cardboard$/i); servidor = s && s.authStatus !== 'needs_reauth' ? s.server : null; return servidor;
}
export const hayPuente = (): boolean => !!servidor;
/** Llama y, si el trabajo tarda, espera a que termine. */
async function pedir(tool: string, input: Record<string, unknown>, senal?: AbortSignal) {
  if (!servidor) throw errorPropio('Cardboard no está conectado.', 'server_not_connected');
  let r = await llamar(servidor, tool, { ...input, context: PARA }, senal);
  for (let i = 0; i < 12; i++) { const id = datos(r).job_id; if (typeof id !== 'string' || imagenDe(r) || datos(r).added) break; await espera(1500, senal); r = await llamar(servidor, 'job_status', { job_id: id, context: PARA }, senal); }
  return r;
}
async function abrirProyecto(senal?: AbortSignal): Promise<string> {
  if (proyecto) return proyecto;
  const l = datos(await pedir('list_projects', { search: 'Puente de imágenes', limit: 10 }, senal)), v = lista(l.projects ?? l.items).map(obj).find((x) => x.name === PROYECTO);
  proyecto = String(v?.id ?? datos(await pedir('create_project', { name: PROYECTO }, senal)).id ?? '');
  if (!proyecto) throw errorPropio('Cardboard no abrió el proyecto que sirve de puente.', 'sin_puente'); return proyecto;
}
async function bajar(url: string, senal?: AbortSignal): Promise<string> {
  const k = medios.get(url); if (k) return k;
  const d = datos(await pedir('download_media', { project: await abrirProyecto(senal), url }, senal)), id = obj(lista(d.added)[0]).id;
  if (typeof id !== 'string' || !id) { const f = obj(lista(d.failures)[0]); throw errorPropio(`Cardboard no pudo bajar el archivo${f.reason || f.error ? `: ${String(f.reason ?? f.error).slice(0, 160)}` : '.'}`, 'sin_bajar'); }
  medios.set(url, id); return id;
}
async function foto(media: string, en: number, ancho: number, senal?: AbortSignal): Promise<Blob> {
  const i = imagenDe(await pedir('grab_frame', { project: await abrirProyecto(senal), media, at: Math.round(en * 1000) / 1000, width: ancho }, senal));
  if (!i) throw errorPropio('Cardboard no devolvió la imagen.', 'sin_imagen'); return base64ABlob(i.data, i.mime);
}
export const traerImagen = async (url: string, senal?: AbortSignal): Promise<Blob> => foto(await bajar(url, senal), 0, 1920, senal);
/** Un dibujo suelto del video, para la portada. */
export const traerPortada = async (url: string, en: number, senal?: AbortSignal): Promise<Blob> => foto(await bajar(url, senal), en, 960, senal);
/** Trae el video dibujo a dibujo. A 12 por segundo sale animado «en doses», como el anime. */
export async function traerVideo(url: string, dur: number, fps: number, avance: (hechos: number, total: number) => void, senal?: AbortSignal): Promise<Blob[]> {
  const m = await bajar(url, senal), n = Math.max(1, Math.floor(dur * fps)); let k = 0; avance(0, n);
  return enParalelo(Array.from({ length: n }, (_, i) => i), 4, async (i) => {
    let b: Blob; const t = Math.min(dur - 0.02, (i + 0.25) / fps);
    try { b = await foto(m, t, 1536, senal); } catch (e) { const c = (e as { code?: string; retryAfterMs?: number }); if (senal?.aborted || !['rate_limited', 'server_unavailable', 'upstream_error'].includes(c.code ?? '')) throw e; await espera(Math.min(20_000, c.retryAfterMs ?? 5000), senal); b = await foto(m, t, 1536, senal); }
    avance(++k, n); return b;
  });
}
