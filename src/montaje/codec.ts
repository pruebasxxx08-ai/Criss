// Leer y escribir video dentro del navegador, sin servidores.
import { type InputVideoTrack, ALL_FORMATS, AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, Conversion, Input, Mp4OutputFormat, Output, Quality, canEncodeAudio, getFirstEncodableVideoCodec } from 'mediabunny';
import { errorPropio } from '../nucleo/plataforma';
import { cancelado } from '../nucleo/util';

const par = (n: number): number => Math.max(2, Math.round(n / 2) * 2);
export const calidad = (alto: number, fps: number): Quality => { void fps; return alto >= 1000 ? new Quality(0.85) : new Quality(0.8); };
/** Códec de video que este navegador sabe escribir, o null. */
export async function codecVideo(ancho: number, alto: number): Promise<'avc' | 'hevc' | 'vp9' | 'av1' | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  try { return (await getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: par(ancho), height: par(alto) })) as 'avc' | null; } catch { return null; }
}
let aacListo: Promise<boolean> | null = null;
/** Prepara el sonido AAC. Si el navegador no lo trae, carga uno propio. */
export const prepararAAC = (): Promise<boolean> => (aacListo ??= (async () => {
  try { if (await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000 })) return true; } catch { /* se prueba el propio */ }
  try { const { registerAacEncoder } = await import('@mediabunny/aac-encoder'); registerAacEncoder(); return await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000 }); } catch { return false; }
})());

export interface Escritor { /** Falso si se pidió sonido pero el navegador no puede codificarlo. */ conSonido: boolean; lienzo: HTMLCanvasElement; g: CanvasRenderingContext2D; fotograma(i: number): Promise<void>; sonido(b: AudioBuffer): Promise<void>; cerrar(): Promise<Blob>; tirar(): Promise<void> }
export async function abrirEscritor(ancho: number, alto: number, fps: number, conSonido: boolean): Promise<Escritor> {
  const w = par(ancho), h = par(alto), codec = await codecVideo(w, h); if (!codec) throw errorPropio('Este navegador no puede crear videos. Abre la app en Chrome, Edge o Safari al día.', 'sin_codec');
  const lienzo = document.createElement('canvas'); lienzo.width = w; lienzo.height = h; const g = lienzo.getContext('2d', { alpha: false })!, target = new BufferTarget(), out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const v = new CanvasSource(lienzo, { codec, quality: calidad(h, fps), keyFrameInterval: 1 }); out.addVideoTrack(v, { frameRate: fps });
  let a: AudioBufferSource | null = null; if (conSonido && (await prepararAAC())) { a = new AudioBufferSource({ codec: 'aac', bitrate: 192_000 }); out.addAudioTrack(a); }
  await out.start(); let vivo = true;
  return {
    conSonido: !!a, lienzo, g, fotograma: (i) => v.add(i / fps, 1 / fps), sonido: async (b) => { await a?.add(b); },
    cerrar: async () => { await out.finalize(); vivo = false; return new Blob([target.buffer!], { type: 'video/mp4' }); }, tirar: async () => { if (vivo) { vivo = false; await out.cancel().catch(() => undefined); } },
  };
}
/** Une dibujos sueltos en un clip MP4. */
export async function dibujosAClip(fotos: Blob[], fps: number, avance?: (k: number) => void): Promise<{ blob: Blob; ancho: number; alto: number }> {
  const p = await createImageBitmap(fotos[0]!), w = p.width, h = p.height; p.close(); const e = await abrirEscritor(w, h, fps, false);
  try { for (let i = 0; i < fotos.length; i++) { const im = await createImageBitmap(fotos[i]!); e.g.drawImage(im, 0, 0, e.lienzo.width, e.lienzo.height); im.close(); await e.fotograma(i); avance?.((i + 1) / fotos.length); } return { blob: await e.cerrar(), ancho: e.lienzo.width, alto: e.lienzo.height }; } catch (x) { await e.tirar(); throw x; }
}

export interface Clip { ancho: number; alto: number; dur: number; pista: InputVideoTrack; entrada: Input; sonido: boolean }
/** Abre un clip para leerlo fotograma a fotograma. Null si el navegador no entiende ese video. */
export async function abrirClip(b: Blob): Promise<Clip | null> {
  try {
    const entrada = new Input({ source: new BlobSource(b), formats: ALL_FORMATS }), pista = await entrada.getPrimaryVideoTrack(); if (!pista || !(await pista.canDecode())) return null;
    const a = await entrada.getPrimaryAudioTrack().catch(() => null); return { ancho: await pista.getDisplayWidth(), alto: await pista.getDisplayHeight(), dur: await entrada.computeDuration(), pista, entrada, sonido: !!a };
  } catch { return null; }
}
export const lector = (c: Clip, ancho: number, alto: number): CanvasSink => new CanvasSink(c.pista, { width: par(ancho), height: par(alto), fit: 'cover', poolSize: 3 });
/** El sonido propio de un clip, o null. */
export async function sonidoDeClip(b: Blob, ctx: BaseAudioContext): Promise<AudioBuffer | null> {
  try {
    const en = new Input({ source: new BlobSource(b), formats: ALL_FORMATS }), t = await en.getPrimaryAudioTrack(); if (!t || !(await t.canDecode())) return null;
    const ps: { t: number; b: AudioBuffer }[] = []; let fin = 0; for await (const x of new AudioBufferSink(t).buffers()) { ps.push({ t: x.timestamp, b: x.buffer }); fin = Math.max(fin, x.timestamp + x.duration); }
    if (!ps.length) return null; const sr = ps[0]!.b.sampleRate, n = ps[0]!.b.numberOfChannels, r = ctx.createBuffer(n, Math.ceil(fin * sr) + 1, sr);
    for (const p of ps) for (let c = 0; c < n; c++) { const o = Math.round(p.t * sr), d = p.b.getChannelData(Math.min(c, p.b.numberOfChannels - 1)); if (o >= 0 && o < r.length) r.copyToChannel(d.subarray(0, Math.min(d.length, r.length - o)) as Float32Array<ArrayBuffer>, c, o); }
    return r;
  } catch { return null; }
}
/** Deja un video tuyo en MP4 y por debajo del tamaño que admite el almacén. */
export async function ajustarVideo(b: Blob, tope: number, avance: (k: number) => void, senal?: AbortSignal): Promise<Blob> {
  const ok = /^video\/(mp4|webm)$/.test(b.type) && b.size <= tope; if (ok) return b;
  const c = await abrirClip(b); if (!c) throw errorPropio('No puedo abrir ese video. Prueba con un MP4.', 'sin_abrir');
  const kbps = Math.min(8e6, Math.max(8e5, (tope * 0.86 * 8) / Math.max(1, c.dur) - 128_000)), alto = Math.min(c.alto, kbps > 3e6 ? 1080 : kbps > 1.4e6 ? 720 : 480), out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  await prepararAAC(); const conv = await Conversion.init({ input: c.entrada, output: out, video: { height: par(alto), codec: (await codecVideo((c.ancho * alto) / c.alto, alto)) ?? 'avc', bitrate: kbps, forceTranscode: true }, audio: { codec: 'aac', bitrate: 128_000 } });
  if (!conv.isValid) throw errorPropio('Este navegador no puede convertir ese video. Prueba con un MP4 más corto.', 'sin_codec');
  conv.onProgress = avance; const corta = () => { void conv.cancel(); }; senal?.addEventListener('abort', corta, { once: true });
  try { await conv.execute(); } catch (e) { if (senal?.aborted) throw cancelado(); throw e; } finally { senal?.removeEventListener('abort', corta); }
  const r = new Blob([(out.target as BufferTarget).buffer!], { type: 'video/mp4' }); if (r.size > tope) throw Object.assign(new Error('too_large'), { code: 'too_large' }); return r;
}
