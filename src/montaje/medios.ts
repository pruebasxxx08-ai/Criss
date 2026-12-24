// Imágenes y clips listos para pintar, sin llenar la memoria.
import type { Proyecto } from '../nucleo/tipos';
import { leerArchivo, urlArchivo } from '../nucleo/almacen';
import { type Tramo } from './linea';
import type { Imagen } from './pintar';

const LADO = 1920, MAX = 10; const mapas = new Map<string, Promise<Imagen | null>>();
export function mapa(id: string): Promise<Imagen | null> {
  let p = mapas.get(id); if (p) { mapas.delete(id); mapas.set(id, p); return p; }
  p = (async () => {
    const b = await leerArchivo(id); let im = await createImageBitmap(b); const k = LADO / Math.max(im.width, im.height);
    if (k < 1) { const c = await createImageBitmap(im, { resizeWidth: Math.round(im.width * k), resizeHeight: Math.round(im.height * k), resizeQuality: 'high' }).catch(() => null); if (c) { im.close(); im = c; } }
    return { src: im, w: im.width, h: im.height };
  })().catch(() => null);
  mapas.set(id, p); while (mapas.size > MAX) { const [k, v] = mapas.entries().next().value!; mapas.delete(k); void v.then((x) => setTimeout(() => (x?.src as ImageBitmap | undefined)?.close?.(), 3000)); } return p;
}
/** Letras del montaje: hay que cargarlas antes de pintar en el lienzo. */
let letrasListas: Promise<unknown> | null = null;
export const letras = (): Promise<unknown> => (letrasListas ??= Promise.race([Promise.all(['400 40px "Dela Gothic One"', '700 40px "M PLUS 2"'].map((f) => document.fonts.load(f, 'AaÑñáéíóúü¡¿!?'))), new Promise((r) => setTimeout(r, 4000))]).catch(() => undefined));

/** Un reproductor oculto por clip. Se usa en la vista previa; al exportar se leen los fotogramas exactos. */
export class Cinta {
  readonly v = document.createElement('video'); listo = false; roto = false; private destino = -1; private buscando = false; private avisos: (() => void)[] = [];
  constructor(readonly id: string) {
    this.v.muted = true; this.v.playsInline = true; this.v.preload = 'auto'; this.v.setAttribute('playsinline', '');
    const pinta = () => { this.listo = this.v.readyState >= 2; this.avisa(); }; this.v.addEventListener('loadeddata', pinta); this.v.addEventListener('canplay', pinta); this.v.addEventListener('error', () => { this.roto = true; this.avisa(); });
    this.v.addEventListener('seeked', () => { this.buscando = false; if (Math.abs(this.destino - this.v.currentTime) > 0.02 && this.destino >= 0) this.busca(); else this.avisa(); });
    void urlArchivo(id).then((u) => { this.v.src = u; this.v.load(); }, () => { this.roto = true; this.avisa(); });
  }
  private avisa(): void { for (const f of this.avisos) f(); }
  alCambiar(f: () => void): void { this.avisos.push(f); }
  private busca(): void { if (this.buscando || this.v.readyState < 1) return; this.buscando = true; this.v.currentTime = this.destino; }
  /** Parado: enseña el fotograma del segundo `s`. */
  mostrar(s: number): void { if (!this.v.paused) this.v.pause(); this.destino = Math.max(0, s) + 0.004; if (Math.abs(this.v.currentTime - this.destino) > 0.012) this.busca(); }
  /** En marcha: sigue al reloj y solo corrige si se separa. */
  seguir(s: number, vel: number): void { this.destino = -1; this.v.playbackRate = Math.min(4, Math.max(0.25, vel)); if (Math.abs(this.v.currentTime - s) > 0.14 && !this.v.seeking && this.v.readyState >= 1) this.v.currentTime = s; if (this.v.paused) void this.v.play().catch(() => undefined); }
  parar(): void { if (!this.v.paused) this.v.pause(); }
  imagen(): Imagen | null { return !this.roto && this.v.readyState >= 2 && this.v.videoWidth ? { src: this.v, w: this.v.videoWidth, h: this.v.videoHeight } : null; }
  tirar(): void { this.avisos = []; this.v.pause(); this.v.removeAttribute('src'); this.v.load(); }
}
/** El archivo que necesita un tramo, si lo hay. */
export const archivoDe = (t: Tramo): string | null => (t.fuente === 'video' ? t.plano.video?.blob : t.fuente === 'imagen' ? t.plano.imagen?.blob : null) ?? null;
export type { Proyecto };
