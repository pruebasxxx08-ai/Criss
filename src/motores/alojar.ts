// Kling solo acepta enlaces. Para enviarle un boceto de la app o una imagen tuya, Picsart la aloja
// un rato y devuelve un enlace temporal. No gasta créditos ni guarda nada en tu Drive.
import { errorPropio } from '../nucleo/plataforma';
import { lista, obj } from '../nucleo/validar';
import { blobABase64 } from '../nucleo/util';
import { datos, elegir, llamar, servidores } from './conector';

let servidor: string | null = null; const hechos = new WeakMap<Blob, { url: string; cuando: number }>();
export const reiniciarAlojar = (): void => { servidor = null; };
export async function buscarAlojador(): Promise<string | null> { const s = elegir(await servidores(), /picsart/i); servidor = s && s.authStatus !== 'needs_reauth' ? s.server : null; return servidor; }
export const hayAlojador = (): boolean => !!servidor;

/** Reduce la imagen hasta que quepa en una llamada (la página admite 1 MB por llamada). */
export async function aligerar(b: Blob, lado = 1536, tope = 640_000): Promise<Blob> {
  const im = await createImageBitmap(b); let k = Math.min(1, lado / Math.max(im.width, im.height)), q = 0.9, r = b;
  for (let i = 0; i < 7; i++) {
    const c = document.createElement('canvas'); c.width = Math.max(300, Math.round(im.width * k)); c.height = Math.max(300, Math.round(im.height * k)); const g = c.getContext('2d')!; g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    r = await new Promise<Blob>((ok, mal) => c.toBlob((x) => (x ? ok(x) : mal(new Error('No se pudo preparar la imagen'))), 'image/jpeg', q)); if (r.size <= tope) break; if (q > 0.7) q -= 0.1; else k *= 0.8;
  }
  im.close(); return r;
}
export async function alojar(b: Blob, senal?: AbortSignal): Promise<string> {
  const h = hechos.get(b); if (h && Date.now() - h.cuando < 40 * 60_000) return h.url;
  if (!servidor) throw errorPropio('Para enviar tus propias imágenes a Kling hace falta el conector de Picsart.', 'server_not_connected');
  const p = await aligerar(b), r = obj(lista(datos(await llamar(servidor, 'picsart_upload_urls', { files: [{ url: `data:image/jpeg;base64,${await blobABase64(p)}` }] }, senal)).items)[0]), url = String(r.url ?? '');
  if (!url.startsWith('https://')) throw errorPropio(`Picsart no pudo preparar la imagen${r.error ? `: ${String(r.error).slice(0, 160)}` : '.'}`, 'sin_alojar');
  hechos.set(b, { url, cuando: Date.now() }); return url;
}
