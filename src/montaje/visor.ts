// El visor: reproduce la película en un lienzo y deja moverse fotograma a fotograma.
import { signal } from '@preact/signals';
import { type Proyecto, FPS } from '../nucleo/tipos';
import { aBuffer, altavoz, bandaSonora } from '../sonido/sonar';
import { type Tramo, largoDe, localDe, segundoClip, tramoEn, tramos } from './linea';
import { Cinta, archivoDe, letras, mapa } from './medios';
import { type Imagen, type OpPintar, pintar } from './pintar';

export class Visor {
  readonly cuadro = signal(0); readonly tocando = signal(false); readonly largo = signal(0); readonly mezclando = signal(false);
  ts: Tramo[] = []; private p: Proyecto | null = null; private g: CanvasRenderingContext2D | null = null; private raf = 0; private pedido = 0; private vivo = true;
  private cintas = new Map<string, Cinta>(); private quietas = new Map<string, Imagen>(); private fuente: AudioBufferSourceNode | null = null; private volumen = 1; private salida: GainNode | null = null;
  private t0 = 0; private f0 = 0; private ctx: AudioContext | null = null; private suena = false; private rango: [number, number] | null = null; private bucle = false; op: OpPintar = {};

  /** Conecta un lienzo. Se puede cambiar de lienzo sin perder el sitio. */
  lienzo(c: HTMLCanvasElement | null): void { this.g = c?.getContext('2d') ?? null; if (c) this.repintar(); }
  poner(p: Proyecto): void {
    const viejo = this.ts[0] ? largoDe(this.ts) : 0; this.p = p; this.ts = tramos(p); const n = largoDe(this.ts); this.largo.value = n; if (this.cuadro.value > n - 1) this.cuadro.value = Math.max(0, n - 1);
    if (this.tocando.value && viejo !== n) this.parar(); const usan = new Set(this.ts.map(archivoDe)); for (const [k, c] of this.cintas) if (!usan.has(k)) { c.tirar(); this.cintas.delete(k); } this.repintar();
  }
  tramo(): Tramo | undefined { return tramoEn(this.ts, this.cuadro.value); }
  silencio(si: boolean): void { this.volumen = si ? 0 : 1; if (this.salida) this.salida.gain.value = this.volumen; }

  // ---------- imagen ----------
  private cinta(id: string): Cinta { let c = this.cintas.get(id); if (!c) { while (this.cintas.size >= 4) { const [k, v] = this.cintas.entries().next().value!; v.tirar(); this.cintas.delete(k); } c = new Cinta(id); c.alCambiar(() => { if (!this.tocando.value) this.repintar(); }); this.cintas.set(id, c); } return c; }
  private quieta(id: string): Imagen | null { const q = this.quietas.get(id); if (q) return q; void mapa(id).then((im) => { if (!im || !this.vivo) return; this.quietas.set(id, im); while (this.quietas.size > 5) this.quietas.delete(this.quietas.keys().next().value!); if (!this.tocando.value) this.repintar(); }); return null; }
  repintar(): void { if (this.pedido || !this.vivo) return; this.pedido = requestAnimationFrame(() => { this.pedido = 0; this.dibuja(); }); }
  private dibuja(): void {
    const g = this.g, p = this.p, t = this.tramo(); if (!g || !p || !t) return; const f = localDe(t, this.cuadro.value), id = archivoDe(t); let im: Imagen | null = null;
    if (id && t.fuente === 'video') { const c = this.cinta(id), s = segundoClip(t.plano, f); if (this.tocando.value) c.seguir(s, t.plano.velocidad); else c.mostrar(s); im = c.imagen(); if (!im) { const q = t.plano.imagen?.blob ?? t.plano.video?.portada; im = q ? this.quieta(q) : null; } } else if (id) im = this.quieta(id);
    pintar(g, g.canvas.width, g.canvas.height, p, im ? t : { ...t, fuente: 'boceto' }, f, im, this.op);
    // Se adelanta el trabajo del plano siguiente para que no haya parpadeos.
    const s = this.ts[t.i + 1]; if (s && t.desde + t.largo - this.cuadro.value < 30) { const q = archivoDe(s); if (q && s.fuente === 'video') { const c = this.cinta(q); if (!c.listo || c.v.paused) c.mostrar(s.plano.recorte); } else if (q) this.quieta(q); }
    if (this.tocando.value) for (const [k, c] of this.cintas) if (k !== id) c.parar();
  }

  // ---------- movimiento ----------
  ir(f: number): void { const n = this.largo.value, q = Math.max(0, Math.min(n - 1, Math.round(f))); if (this.tocando.value) { this.cuadro.value = q; void this.tocar(this.rango, this.bucle); return; } if (q !== this.cuadro.value) this.cuadro.value = q; this.repintar(); }
  paso(d: number): void { if (this.tocando.value) this.parar(); this.ir(this.cuadro.value + d); }
  /** Reproduce desde donde está. Con `rango` se queda dentro de esos fotogramas. */
  async tocar(rango: [number, number] | null = null, bucle = false): Promise<void> {
    if (!this.p || !this.largo.value) return; this.corta(); this.rango = rango; this.bucle = bucle; const [a, b] = rango ?? [0, this.largo.value]; if (this.cuadro.value < a || this.cuadro.value >= b - 1) this.cuadro.value = a;
    this.tocando.value = true; this.suena = false; this.f0 = this.cuadro.value; this.t0 = performance.now() / 1000; const ctx = altavoz(); this.ctx = ctx; void letras(); const yo = this.p; this.raf = requestAnimationFrame(this.tic);
    if (!ctx || this.p.montaje.volEfectos + this.p.montaje.volMusica + this.p.montaje.volClips <= 0) return;
    this.mezclando.value = true; try { const m = await bandaSonora(this.p, this.ts); if (!this.tocando.value || this.p !== yo || this.ctx !== ctx) return; this.arranca(ctx, aBuffer(m, ctx)); } catch { /* sigue sin sonido */ } finally { this.mezclando.value = false; }
  }
  private arranca(ctx: AudioContext, b: AudioBuffer): void {
    this.callar(); const ahora = this.ahora(), s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = this.volumen; s.buffer = b; s.connect(g); g.connect(ctx.destination); const en = ctx.currentTime + 0.03, pos = Math.max(0, ahora / FPS + 0.03); if (pos >= b.duration) return;
    s.start(en, pos); this.fuente = s; this.salida = g; this.suena = true; this.f0 = pos * FPS; this.t0 = en;
  }
  /** Fotograma que toca ahora, con el reloj del sonido si está sonando. */
  private ahora(): number { const lat = this.suena ? Math.min(0.3, this.ctx?.outputLatency || this.ctx?.baseLatency || 0) : 0, t = this.suena && this.ctx ? this.ctx.currentTime - lat : performance.now() / 1000; return this.f0 + (t - this.t0) * FPS; }
  private tic = (): void => {
    if (!this.tocando.value) return; const [a, b] = this.rango ?? [0, this.largo.value], f = Math.max(this.suena ? 0 : a, Math.floor(this.ahora()));
    if (f >= b) { if (this.bucle) { this.cuadro.value = a; void this.tocar(this.rango, true); return; } this.cuadro.value = b - 1; this.parar(); return; }
    if (f !== this.cuadro.value) this.cuadro.value = Math.max(a, f); this.dibuja(); this.raf = requestAnimationFrame(this.tic);
  };
  private callar(): void { try { this.fuente?.stop(); } catch { /* ya estaba parado */ } this.fuente?.disconnect(); this.salida?.disconnect(); this.fuente = null; this.salida = null; }
  private corta(): void { cancelAnimationFrame(this.raf); this.callar(); this.suena = false; }
  parar(): void { this.corta(); if (!this.tocando.value) return; this.tocando.value = false; for (const c of this.cintas.values()) c.parar(); this.repintar(); }
  cerrar(): void { this.parar(); this.vivo = false; cancelAnimationFrame(this.pedido); for (const c of this.cintas.values()) c.tirar(); this.cintas.clear(); this.quietas.clear(); this.g = null; }
}
