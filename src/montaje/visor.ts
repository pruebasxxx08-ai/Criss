// El visor: reproduce la película en un lienzo y deja moverse fotograma a fotograma.
import { signal } from '@preact/signals';
import { type Proyecto, FPS } from '../nucleo/tipos';
import { aBuffer, altavoz, bandaSonora } from '../sonido/sonar';
import { type Tramo, largoDe, localDe, tramoEn, tramos } from './linea';
import { Proyector, archivoDe, letras } from './medios';
import { type OpPintar, pintar } from './pintar';

export class Visor {
  readonly cuadro = signal(0); readonly tocando = signal(false); readonly largo = signal(0); readonly mezclando = signal(false);
  ts: Tramo[] = []; private p: Proyecto | null = null; private g: CanvasRenderingContext2D | null = null; private raf = 0; private pedido = 0; private vivo = true;
  private sala = new Proyector(() => { if (!this.tocando.value) this.repintar(); }); private vacio = true; private fuente: AudioBufferSourceNode | null = null; private volumen = 1; private salida: GainNode | null = null;
  private t0 = 0; private f0 = 0; private ctx: AudioContext | null = null; private suena = false; private rango: [number, number] | null = null; private bucle = false; op: OpPintar = {};

  /** Conecta un lienzo. Se puede cambiar de lienzo sin perder el sitio. */
  lienzo(c: HTMLCanvasElement | null): void { this.g = c?.getContext('2d') ?? null; this.vacio = true; if (c) this.repintar(); }
  poner(p: Proyecto): void {
    const viejo = this.ts[0] ? largoDe(this.ts) : 0; this.p = p; this.ts = tramos(p); const n = largoDe(this.ts); this.largo.value = n; if (this.cuadro.value > n - 1) this.cuadro.value = Math.max(0, n - 1);
    if (this.tocando.value && viejo !== n) this.parar(); this.sala.quedan(new Set(this.ts.map(archivoDe))); this.repintar();
  }
  tramo(): Tramo | undefined { return tramoEn(this.ts, this.cuadro.value); }
  silencio(si: boolean): void { this.volumen = si ? 0 : 1; if (this.salida) this.salida.gain.value = this.volumen; }

  // ---------- imagen ----------
  repintar(): void { if (this.pedido || !this.vivo) return; this.pedido = requestAnimationFrame(() => { this.pedido = 0; this.dibuja(); }); }
  private dibuja(): void {
    const g = this.g, p = this.p, t = this.tramo(); if (!g || !p || !t) return; const f = localDe(t, this.cuadro.value), va = this.tocando.value, im = this.sala.imagen(t, f, va);
    // Mientras algo se abre se queda lo anterior: así nunca asoma el boceto entre dos dibujos.
    if (im !== undefined) { pintar(g, g.canvas.width, g.canvas.height, p, im ? t : { ...t, fuente: 'boceto' }, f, im, this.op); this.vacio = false; }
    else if (this.vacio) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0f0d14'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); }
    this.sala.adelanta(this.ts, t.i, this.cuadro.value); if (va) this.sala.parar(archivoDe(t));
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
  parar(): void { this.corta(); if (!this.tocando.value) return; this.tocando.value = false; this.sala.parar(); this.repintar(); }
  cerrar(): void { this.parar(); this.vivo = false; cancelAnimationFrame(this.pedido); this.sala.cerrar(); this.g = null; }
}
