// Conversación con Claude desde la página. Siempre pide JSON y siempre lo revisa antes de usarlo.
import { signal } from '@preact/signals';
import { type OpSample, type RespSample, type Sample, errorPropio, usar } from '../nucleo/plataforma';
import { leerJSON } from '../nucleo/json';

let cliente: Sample | null = null; let buscado: Promise<Sample | null> | null = null; const listo = signal(false);
/** Lo que Claude puede hacer en esta cuenta: buscar en la web y mirar imágenes. Se pregunta una vez. */
export const poderes = signal({ web: false, mirar: 0 });
export const conectarClaude = (): Promise<Sample | null> => (buscado ??= usar('sample').then((s) => {
  cliente = s; listo.value = !!s; void (async () => { try { const l = await s?.limits?.(); poderes.value = { web: !!l?.webSearch, mirar: l?.images ? Math.max(1, l.images.maxCount || 1) : 0 }; } catch { /* sin extras */ } })(); return s;
}));
/** Se puede leer desde la interfaz: se vuelve a pintar cuando Claude aparece. */
export const hayClaude = (): boolean => listo.value;
export const reiniciarClaude = (): void => { cliente = null; buscado = null; listo.value = false; poderes.value = { web: false, mirar: 0 }; };

export interface Pedido { senal?: AbortSignal; alEscribir?: (texto: string) => void; imagenes?: Blob[]; nivel?: 'quick' | 'default' | 'complex'; buscar?: boolean }
async function pedir(entrada: string, o: Pedido): Promise<RespSample> {
  const s = cliente ?? (await conectarClaude()); if (!s) throw errorPropio('Claude no está disponible en esta vista. Abre la app desde claude.ai con tu sesión iniciada.', 'capability_disabled');
  const op: OpSample = { cache: false, modelTier: o.nivel ?? 'default' };
  if (o.senal) op.signal = o.senal; if (o.imagenes?.length) op.images = o.imagenes; if (o.buscar) op.webSearch = true; if (o.alEscribir) op.onText = (e) => o.alEscribir!(e.text);
  return s(entrada, op);
}
/** Pide datos y los convierte. Si la respuesta llega rota, lo intenta una sola vez más. */
export async function pedirDatos<T>(entrada: string, convertir: (v: unknown) => T, o: Pedido = {}): Promise<{ datos: T; fuentes: { titulo: string; url: string }[] }> {
  const lee = (r: RespSample) => ({ datos: convertir(leerJSON(r.text)), fuentes: (r.sources ?? []).filter((f) => typeof f?.url === 'string' && f.url.startsWith('https://')).map((f) => ({ titulo: String(f.title ?? f.url).slice(0, 120), url: f.url! })).slice(0, 5) });
  const r = await pedir(entrada, o);
  try { return lee(r); } catch (e) {
    if (o.senal?.aborted) throw e;
    const otra = await pedir(`${entrada}\n\nTu respuesta anterior no se pudo leer. Devuelve solo el JSON pedido, completo, sin texto alrededor y con textos más cortos.`, o);
    try { return lee(otra); } catch { throw Object.assign(new Error('invalid_json'), { code: 'invalid_json' }); }
  }
}
