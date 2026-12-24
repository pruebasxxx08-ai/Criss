// Imágenes y clips listos para pintar, sin llenar la memoria.
import type { Plano, Proyecto } from '../nucleo/tipos';
import { leerArchivo, urlClip } from '../nucleo/almacen';
import { type Tramo, segundoClip } from './linea';
import type { Imagen } from './pintar';

const LADO = 1920, MAX = 10;
/** `im` falta mientras se abre y es nula si no se pudo abrir. */
interface Abierta { p: Promise<Imagen | null>; im?: Imagen | null }
const mapas = new Map<string, Abierta>();
function abrir(id: string): Abierta {
  const ya = mapas.get(id); if (ya) { mapas.delete(id); mapas.set(id, ya); return ya; }
  const a: Abierta = { p: (async () => {
    const b = await leerArchivo(id); let im = await createImageBitmap(b); const k = LADO / Math.max(im.width, im.height);
    if (k < 1) { const c = await createImageBitmap(im, { resizeWidth: Math.round(im.width * k), resizeHeight: Math.round(im.height * k), resizeQuality: 'high' }).catch(() => null); if (c) { im.close(); im = c; } }
    return { src: im, w: im.width, h: im.height };
  })().catch(() => null) };
  // Si falla se vuelve a intentar al rato: en el celular la red va y viene.
  void a.p.then((im) => { a.im = im; if (!im) setTimeout(() => { if (mapas.get(id) === a) mapas.delete(id); }, 4000); });
  mapas.set(id, a); while (mapas.size > MAX) { const [k, v] = mapas.entries().next().value!; mapas.delete(k); void v.p.then((x) => setTimeout(() => (x?.src as ImageBitmap | undefined)?.close?.(), 3000)); } return a;
}
export const mapa = (id: string): Promise<Imagen | null> => abrir(id).p;
/** La imagen si ya está abierta. Sin valor: todavía se está abriendo. Nula: no se puede abrir. No la guardes: pídela cada vez, que las viejas se cierran. */
export const mapaYa = (id: string): Imagen | null | undefined => abrir(id).im;
/** Letras del montaje: hay que cargarlas antes de pintar en el lienzo. */
let letrasListas: Promise<unknown> | null = null;
export const letras = (): Promise<unknown> => (letrasListas ??= Promise.race([Promise.all(['400 40px "Dela Gothic One"', '700 40px "M PLUS 2"'].map((f) => document.fonts.load(f, 'AaÑñáéíóúü¡¿!?'))), new Promise((r) => setTimeout(r, 4000))]).catch(() => undefined));

/** Un reproductor oculto por clip. Se usa en la vista previa; al exportar se leen los fotogramas exactos. */
export class Cinta {
  readonly v = document.createElement('video'); listo = false; roto = false; private destino = -1; private buscando = false; private url = ''; private fuera = false; private avisos: (() => void)[] = [];
  constructor(readonly id: string) {
    this.v.muted = true; this.v.playsInline = true; this.v.preload = 'auto'; this.v.setAttribute('playsinline', '');
    const pinta = () => { this.listo = this.v.readyState >= 2; this.avisa(); }; this.v.addEventListener('loadeddata', pinta); this.v.addEventListener('canplay', pinta); this.v.addEventListener('error', () => { this.roto = true; this.avisa(); });
    this.v.addEventListener('seeked', () => { this.buscando = false; if (Math.abs(this.destino - this.v.currentTime) > 0.02 && this.destino >= 0) this.busca(); else this.avisa(); });
    void urlClip(id).then((u) => { if (this.fuera) { URL.revokeObjectURL(u); return; } this.url = u; this.v.src = u; this.v.load(); }, () => { this.roto = true; this.avisa(); });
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
  tirar(): void { this.avisos = []; this.fuera = true; this.v.pause(); this.v.removeAttribute('src'); this.v.load(); if (this.url) URL.revokeObjectURL(this.url); }
}
/** El archivo que necesita un tramo, si lo hay. */
export const archivoDe = (t: Tramo): string | null => (t.fuente === 'video' ? t.plano.video?.blob : t.fuente === 'imagen' ? t.plano.imagen?.blob : null) ?? null;
/** Abre a tiempo los dibujos y los clips de una película y dice qué se ve en cada fotograma. `avisa` se llama cuando llega algo que faltaba. */
export class Proyector {
  private cintas = new Map<string, Cinta>(); private esperadas = new Set<string>(); private traidas = new Set<string>(); private vivo = true;
  constructor(private avisa: () => void) {}
  private cinta(id: string): Cinta {
    let c = this.cintas.get(id); if (c) { this.cintas.delete(id); this.cintas.set(id, c); return c; }
    while (this.cintas.size >= 4) { const [k, v] = this.cintas.entries().next().value!; v.tirar(); this.cintas.delete(k); }
    c = new Cinta(id); c.alCambiar(() => { if (this.vivo) this.avisa(); }); this.cintas.set(id, c); return c;
  }
  private quieta(id: string): Imagen | null | undefined {
    const im = mapaYa(id); if (im === undefined && !this.esperadas.has(id)) { this.esperadas.add(id); void mapa(id).then(() => { this.esperadas.delete(id); if (this.vivo) this.avisa(); }); } return im;
  }
  /** Lo que se ve de un clip que no está listo: su dibujo. */
  private tapa(x: Plano): Imagen | null | undefined { const q = x.imagen?.blob ?? x.video?.portada; return q ? this.quieta(q) : null; }
  /** Sin valor: todavía se está abriendo, y conviene dejar lo que había. Nula: no hay archivo y toca el boceto. */
  imagen(t: Tramo, f: number, corre: boolean): Imagen | null | undefined {
    const id = archivoDe(t); if (!id) return null; if (t.fuente !== 'video') return this.quieta(id);
    const c = this.cinta(id), s = segundoClip(t.plano, f); if (corre) c.seguir(s, t.plano.velocidad); else c.mostrar(s);
    return c.imagen() ?? (c.roto ? this.tapa(t.plano) : c.listo ? undefined : this.tapa(t.plano) ?? undefined);
  }
  /** Abre lo de los dos segundos siguientes y baja lo de los ocho siguientes, para que ningún plano llegue tarde. */
  adelanta(ts: readonly Tramo[], desde: number, cuadro: number): void {
    let clips = 0, fotos = 0;
    for (let i = desde + 1; i < ts.length; i++) {
      const s = ts[i]!, falta = s.desde - cuadro, q = archivoDe(s); if (falta > 192) break; if (!q) continue; const foto = s.fuente === 'video' ? s.plano.imagen?.blob : q;
      if (falta <= 48 && s.fuente === 'video' && clips < 2) { clips++; const c = this.cinta(q); if (!c.listo || c.v.paused) c.mostrar(s.plano.recorte); }
      if (foto && falta <= 48 && fotos < 5) { fotos++; this.quieta(foto); }
      for (const a of [foto, q]) if (a && !this.traidas.has(a)) { this.traidas.add(a); void leerArchivo(a).catch(() => undefined); }
    }
  }
  /** Suelta los clips que ya no salen en la película. */
  quedan(usan: ReadonlySet<string | null>): void { for (const [k, c] of this.cintas) if (!usan.has(k)) { c.tirar(); this.cintas.delete(k); } }
  parar(menos: string | null = null): void { for (const [k, c] of this.cintas) if (k !== menos) c.parar(); }
  cerrar(): void { this.vivo = false; for (const c of this.cintas.values()) c.tirar(); this.cintas.clear(); }
}
export type { Proyecto };
