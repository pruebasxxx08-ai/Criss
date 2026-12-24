// Dibujos vivos de la interfaz. Un solo reloj reparte el trabajo: solo se anima lo que se ve y sin pasarse de tiempo.
import { signal } from '@preact/signals';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Luchador, Plano, Proyecto, Recurso } from '../nucleo/tipos';
import { leerArchivo, urlArchivo, urlClip } from '../nucleo/almacen';
import { hex } from '../dibujo/mates';
import { clave, medidas, pintarBoceto, pintarLuchador } from '../montaje/bocetos';
import { Proyector, archivoDe, letras } from '../montaje/medios';
import { type Imagen, pintar, tinta } from '../montaje/pintar';
import { largoDe, localDe, tramoEn, tramos } from '../montaje/linea';

// ---------- reloj común ----------
interface Vivo { el: HTMLCanvasElement; ve: boolean; quieto: boolean; fijo: boolean; prioridad: number; ult: number; anima(ms: number): void; para(): void }
const vivos = new Set<Vivo>(); let raf = 0, coste = 6, ordenado = 0; let elegidos: Vivo[] = [];
/** Mientras se reproduce la película, las miniaturas descansan. */
export const descanso = signal(false);
export const calma = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const mira = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { for (const e of es) for (const v of vivos) if (v.el === e.target) { v.ve = e.isIntersecting; } ordenado = 0; arranca(); }, { rootMargin: '40px' }) : null;
function elegir(): void {
  // Un tercio del tiempo de la pantalla como mucho, a unos diez dibujos por segundo.
  const caben = Math.max(1, Math.min(14, Math.floor(340 / (coste * 10)))), alto = innerHeight / 2, l = [...vivos].filter((v) => v.ve && !v.fijo).map((v) => { const r = v.el.getBoundingClientRect(); return { v, d: Math.abs(r.top + r.height / 2 - alto) - v.prioridad * 1e5 }; }).sort((a, b) => a.d - b.d).map((x) => x.v), n = l.slice(0, caben);
  for (const v of elegidos) if (!n.includes(v) && vivos.has(v)) { v.para(); v.quieto = true; } elegidos = n;
}
function tic(ms: number): void {
  raf = 0; if (document.hidden || descanso.value || calma?.matches) { for (const v of elegidos) { v.para(); v.quieto = true; } elegidos = []; return; }
  if (ms - ordenado > 350) { ordenado = ms; elegir(); } if (!elegidos.length) return; const t0 = performance.now();
  for (const v of [...elegidos].sort((a, b) => a.ult - b.ult)) { if (ms - v.ult < 78) continue; const a = performance.now(); v.anima(ms); v.quieto = false; v.ult = ms; coste = coste * 0.92 + (performance.now() - a) * 0.08; if (performance.now() - t0 > 8) break; }
  raf = requestAnimationFrame(tic);
}
export function arranca(): void { if (!raf && vivos.size) raf = requestAnimationFrame(tic); }
if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', arranca); calma?.addEventListener?.('change', arranca); descanso.subscribe(() => arranca()); }

/** Conecta un lienzo al reloj. `pinta(g, w, h, ms)` recibe null cuando debe quedarse quieto. */
export function useLienzo(pinta: (g: CanvasRenderingContext2D, w: number, h: number, ms: number | null) => void, deps: unknown[], op: { fijo?: boolean; prioridad?: number; tope?: number } = {}) {
  const r = useRef<HTMLCanvasElement>(null), f = useRef(pinta), v = useRef<Vivo | null>(null); f.current = pinta;
  useEffect(() => {
    const el = r.current!, g = el.getContext('2d')!; let w = 0, h = 0;
    const mide = () => { const b = el.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2, (op.tope ?? 1600) / Math.max(1, b.width, b.height)), nw = Math.max(2, Math.round(b.width * k)), nh = Math.max(2, Math.round(b.height * k)); if (nw !== w || nh !== h) { w = nw; h = nh; el.width = w; el.height = h; return true; } return false; };
    const pon = (ms: number | null) => { if (w < 4 || h < 4) return; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; f.current(g, w, h, ms); };
    const yo: Vivo = { el, ve: !mira, quieto: true, fijo: !!op.fijo, prioridad: op.prioridad ?? 0, ult: 0, anima: pon, para: () => pon(null) }; v.current = yo; vivos.add(yo); mira?.observe(el);
    const ro = new ResizeObserver(() => { if (mide()) yo.para(); }); ro.observe(el); mide(); yo.para(); arranca(); void letras().then(() => { if (vivos.has(yo) && yo.quieto) yo.para(); });
    return () => { ro.disconnect(); mira?.unobserve(el); vivos.delete(yo); elegidos = elegidos.filter((x) => x !== yo); v.current = null; };
  }, []);
  useEffect(() => { const y = v.current; if (!y) return; y.fijo = !!op.fijo; y.prioridad = op.prioridad ?? 0; if (y.quieto || y.fijo) y.para(); arranca(); }, [...deps, op.fijo, op.prioridad]);
  return r;
}

// ---------- miniaturas ----------
/** Un plano dibujado por la app. Se mueve solo si está a la vista. */
export function Boceto({ p, x, fijo, prioridad, modo = 'color', clase = '' }: { p: Proyecto; x: Plano; fijo?: boolean; prioridad?: number; modo?: 'color' | 'lapiz'; clase?: string }) {
  const r = useLienzo((g, w, h, ms) => {
    const f = ms === null ? clave(x) : Math.floor(((ms / 1000) * 24) % (x.dur + 10)); pintarBoceto(g, w, h, p, x, Math.min(x.dur - 1, f - (f % 2)), modo);
  }, [p.luchadores, p.escenario, x, modo], { ...(fijo !== undefined ? { fijo } : {}), ...(prioridad !== undefined ? { prioridad } : {}), tope: 720 });
  const [w, h] = medidas(p, 16); return <canvas ref={r} class={`dibujo ${clase}`} style={{ aspectRatio: `${w} / ${h}` }} role="img" aria-label={`Boceto: ${x.titulo}`} />;
}
/** La pelea entera, en silencio y sin parar: con sus clips y sus dibujos si los tiene, y en boceto lo que falte. */
export function Cine({ p, clase = '', titulo, quieto = 0 }: { p: Proyecto; clase?: string; titulo: string; quieto?: number }) {
  const ts = useMemo(() => tramos(p), [p.planos]), n = largoDe(ts), [llegan, avisa] = useState(0), sala = useRef<Proyector | null>(null);
  useEffect(() => () => { sala.current?.cerrar(); sala.current = null; }, []);
  const r = useLienzo((g, w, h, ms) => {
    const f = ms === null ? quieto : Math.floor((ms / 1000) * 24 + quieto) % n, t = tramoEn(ts, f); if (!t) return; const q = localDe(t, f), s = (sala.current ??= new Proyector(() => avisa((x) => x + 1))), im = s.imagen(t, q, ms !== null);
    if (ms === null) s.parar(); else { s.adelanta(ts, t.i, f); s.parar(archivoDe(t)); } if (im !== undefined) pintar(g, w, h, p, im ? t : { ...t, fuente: 'boceto' }, q, im);
  }, [p, llegan], { prioridad: 0.5, tope: 960 }), [w, h] = medidas(p, 16); return <canvas ref={r} class={`dibujo ${clase}`} style={{ aspectRatio: `${w} / ${h}` }} role="img" aria-label={titulo} />;
}
/** Un luchador suelto, de cuerpo entero o de cara. */
export function Figura({ l, giro = 32, cara, busto, halo, fijo, campo, clase = '', pose = 'firme_viento' }: { l: Pick<Luchador, 'aspecto' | 'nombre'>; giro?: number; cara?: boolean; busto?: boolean; halo?: boolean; fijo?: boolean; campo?: string; clase?: string; pose?: Parameters<typeof pintarLuchador>[6] extends infer O ? (O extends { pose?: infer P } ? P : never) : never }) {
  const r = useLienzo((g, w, h, ms) => {
    if (campo) { g.fillStyle = campo; g.fillRect(0, 0, w, h); } else g.clearRect(0, 0, w, h);
    pintarLuchador(g, 0, 0, w, h, l, { giro, pose: pose ?? 'firme_viento', fase: ms === null ? 0 : (ms / 1000) * 24, ...(cara ? { cara: true } : {}), ...(busto ? { busto: true } : {}), ...(halo ? { halo: true } : {}) });
  }, [l, giro, cara, busto, halo, campo, pose], { ...(fijo !== undefined ? { fijo } : {}), tope: 1000 });
  return <canvas ref={r} class={`dibujo ${clase}`} role="img" aria-label={`Dibujo de ${l.nombre}`} />;
}
/** Dirección de un archivo guardado, lista para <img> o <video>. */
export function useUrl(id: string | undefined): string | null {
  const [u, pon] = useState<string | null>(null); useEffect(() => { let vivo = true; pon(null); if (id) urlArchivo(id).then((x) => { if (vivo) pon(x); }, () => undefined); return () => { vivo = false; }; }, [id]); return u;
}
export function Foto({ r, alt, clase = '' }: { r: Recurso; alt: string; clase?: string }) { const u = useUrl(r.tipo === 'video' ? r.portada : r.blob); return u ? <img class={`foto ${clase}`} src={u} alt={alt} loading="lazy" decoding="async" /> : <div class={`foto hueca ${clase}`} />; }
/** Clip que se mueve al pasar por encima. Hasta entonces enseña su dibujo y no baja nada: en el celular los videos pesan. */
export function Clip({ r, alt, clase = '', mando }: { r: Recurso; alt: string; clase?: string; mando?: boolean }) {
  const po = useUrl(r.portada), v = useRef<HTMLVideoElement>(null), [pide, pedir] = useState(false), [u, pon] = useState<string | null>(null), va = useRef(false), hace = pide || !!mando || !r.portada, solo = !!mando && !!r.mudo && !calma?.matches;
  useEffect(() => { if (!r.blob || !hace) return; let mia = '', vivo = true; urlClip(r.blob).then((x) => { if (vivo) { mia = x; pon(x); } else URL.revokeObjectURL(x); }, () => undefined); return () => { vivo = false; pon(null); if (mia) URL.revokeObjectURL(mia); }; }, [r.blob, hace]);
  useEffect(() => { if (u && va.current) void v.current?.play().catch(() => undefined); }, [u]);
  if (!r.blob) return r.portada ? <Foto r={r} alt={alt} clase={clase} /> : <div class={`foto hueca ${clase}`} />;
  return <video ref={v} class={`foto ${clase}`} src={u ?? undefined} poster={po ?? undefined} aria-label={alt} muted={!mando || !!r.mudo} controls={!!mando} autoPlay={solo} loop playsInline preload="metadata" onMouseEnter={() => { if (mando) return; va.current = true; pedir(true); void v.current?.play().catch(() => undefined); }} onMouseLeave={() => { if (mando) return; va.current = false; v.current?.pause(); }} />;
}

// ---------- color ----------
const mix = (a: string, b: string, k: number): string => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round((v + (y[i]! - v) * k) * 255).toString(16).padStart(2, '0')).join(''); };
const luz = (c: string): number => { const f = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), [r, g, b] = hex(c); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
export const contraste = (a: string, b: string): number => { const x = luz(a), y = luz(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Oscurece o aclara un color hasta que se pueda leer sobre `fondo`. */
export function legible(c: string, fondo: string, min = 4.6): string { const a = luz(fondo) > 0.4 ? '#000000' : '#ffffff'; for (let k = 0; k <= 1; k += 0.06) { const m = mix(c, a, k); if (contraste(m, fondo) >= min) return m; } return a; }
/** Campo de color de un luchador: su aura, siempre con cuerpo aunque el aura sea casi blanca. */
export function campoDe(aura: string): string { const [r, g, b] = hex(aura), M = Math.max(r, g, b), m = Math.min(r, g, b), s = M ? (M - m) / M : 0; return s < 0.3 ? mix(aura, s < 0.05 ? '#8a90a6' : aura, 0.35) : luz(aura) > 0.72 ? mix(aura, '#7a6a20', 0.14) : aura; }
export interface Colores { a: string; b: string; at: string; bt: string; al: string; bl: string; an: string; bn: string }
export function coloresDe(a: string, b: string): Colores { const x = campoDe(a), y = campoDe(b); return { a: x, b: y, at: tinta(x), bt: tinta(y), al: legible(x, '#ffffff'), bl: legible(y, '#ffffff'), an: legible(x, '#1b1a1f'), bn: legible(y, '#1b1a1f') }; }

// ---------- cartel ----------
export interface LadoCartel { l: Pick<Luchador, 'aspecto' | 'nombre'>; /** Aún no se sabe cómo es: solo su silueta. */ misterio?: boolean; /** Su dibujo de verdad, si ya lo hay. */ foto?: string | undefined; /** Su figura recortada, sin fondo: ocupa el sitio del boceto. */ recorte?: string | undefined }
let taller: HTMLCanvasElement | null = null;
function silueta(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, l: LadoCartel['l'], op: Parameters<typeof pintarLuchador>[6], color: string): void {
  const c = (taller ??= document.createElement('canvas')), W = Math.max(2, Math.ceil(w)), H = Math.max(2, Math.ceil(h)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const q = c.getContext('2d')!; q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W, H);
  pintarLuchador(q, 0, 0, W, H, l, op); q.globalCompositeOperation = 'source-in'; q.fillStyle = color; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'source-over'; g.drawImage(c, x, y, w, h);
}
/** Lo mismo con una figura ya recortada: solo queda su contorno. */
function sombra(g: CanvasRenderingContext2D, im: Imagen, x: number, y: number, w: number, h: number, color: string): void {
  const c = (taller ??= document.createElement('canvas')), W = Math.max(2, Math.ceil(w)), H = Math.max(2, Math.ceil(h)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const q = c.getContext('2d')!; q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W, H);
  q.drawImage(im.src, 0, 0, W, H); q.globalCompositeOperation = 'source-in'; q.fillStyle = color; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'source-over'; g.drawImage(c, x, y, w, h);
}
/** El duelo: dos campos de color partidos en diagonal, con los dos luchadores frente a frente. */
export function pintarCartel(g: CanvasRenderingContext2D, W: number, H: number, A: LadoCartel, B: LadoCartel, fase: number, fotos: readonly [Imagen, Imagen] | null = null, recortes: readonly [Imagen, Imagen] | null = null): void {
  const alto = H > W * 1.05, ca = campoDe(A.l.aspecto.aura), cb = campoDe(B.l.aspecto.aura), an = Math.max(5, Math.min(W, H) * 0.017), u: [number, number] = alto ? [0, H * 0.56] : [W * 0.5 + H * 0.17, 0], v: [number, number] = alto ? [W, H * 0.44] : [W * 0.5 - H * 0.17, H];
  const campo = (lado: 'A' | 'B') => { const q = new Path2D(); q.moveTo(...u); q.lineTo(...v); if (alto) { if (lado === 'A') { q.lineTo(W, 0); q.lineTo(0, 0); } else { q.lineTo(W, H); q.lineTo(0, H); } } else if (lado === 'A') { q.lineTo(0, H); q.lineTo(0, 0); } else { q.lineTo(W, H); q.lineTo(W, 0); } q.closePath(); return q; };
  for (const [s, k, c] of [['A', A, ca], ['B', B, cb]] as const) {
    g.save(); g.clip(campo(s)); g.fillStyle = c; g.fillRect(0, 0, W, H); const cx = alto ? W * (s === 'A' ? 0.36 : 0.64) : W * (s === 'A' ? 0.29 : 0.71), cy = alto ? H * (s === 'A' ? 0.27 : 0.74) : H * 0.52;
    if (fotos) {
      const im = fotos[s === 'A' ? 0 : 1], x0 = alto || s === 'A' ? 0 : W * 0.5 - H * 0.17, y0 = alto && s === 'B' ? H * 0.44 : 0, bw = alto ? W : W * 0.5 + H * 0.17, bh = alto ? H * 0.56 : H, e = Math.max(bw / im.w, bh / im.h);
      g.drawImage(im.src, x0 + (bw - im.w * e) / 2, y0 + (bh - im.h * e) * 0.3, im.w * e, im.h * e); g.restore(); continue;
    }
    // Rayos de tinta y de luz detrás de cada uno.
    const n = 34, R = Math.hypot(W, H); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + (s === 'A' ? 0.05 : 0.11) + Math.floor(fase / 3) * 0.9, r0 = Math.min(W, H) * (0.34 + 0.16 * Math.abs(Math.sin(i * 12.9 + Math.floor(fase / 3)))), an2 = 0.012 + 0.03 * Math.abs(Math.sin(i * 7.3)); g.fillStyle = i % 3 ? mix(c, '#ffffff', 0.34) : mix(c, '#14121c', 0.2); g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a - an2) * R, cy + Math.sin(a - an2) * R); g.lineTo(cx + Math.cos(a + an2) * R, cy + Math.sin(a + an2) * R); g.fill(); }
    const w = alto ? W * 0.86 : Math.min(W * 0.58, H * 1.15), h = alto ? H * 0.54 : H * 1.02, x = alto ? (s === 'A' ? -W * 0.06 : W * 0.2) : s === 'A' ? W * 0.27 - w / 2 : W * 0.73 - w / 2, y = alto ? (s === 'A' ? H * 0.115 : H * 0.49) : H * 0.02, op = { giro: 62, busto: true, fase, pose: 'guardia', expr: 'furia', espejo: s === 'B' } as const;
    const im = recortes?.[s === 'A' ? 0 : 1];
    if (im) {
      // Con un vaivén mínimo, como si respirara. En vertical, la cara queda libre de la casilla del nombre: la de A va arriba y la de B, abajo.
      const e = alto ? Math.min(W * 0.92, H * 0.74) / im.w : Math.min((W * 0.56) / im.w, (H * 1.02) / im.h), iw = im.w * e, ih = im.h * e, ix = alto ? (s === 'A' ? W * 0.45 : W * 0.55) - iw / 2 : cx - iw / 2, iy = (alto ? H * (s === 'A' ? 0.155 : 0.485) : H - ih * 0.97) + Math.sin(fase * 0.13 + (s === 'A' ? 0 : 2)) * H * 0.004;
      if (k.misterio) sombra(g, im, ix, iy, iw, ih, mix(c, '#14121c', 0.86)); else g.drawImage(im.src, ix, iy, iw, ih); g.restore(); continue;
    }
    if (k.misterio) { silueta(g, x, y, w, h, k.l, op, mix(c, '#14121c', 0.86)); } else pintarLuchador(g, x, y, w, h, k.l, op); g.restore();
  }
  g.lineCap = 'butt'; g.strokeStyle = '#14121c'; g.lineWidth = an * 1.9; g.beginPath(); const d = alto ? [W, -0.12 * H] : [-0.34 * H, H], m = Math.hypot(d[0]!, d[1]!), ex = (d[0]! / m) * an * 6, ey = (d[1]! / m) * an * 6; g.moveTo(u[0] - ex, u[1] - ey); g.lineTo(v[0] + ex, v[1] + ey); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = an; g.stroke();
}
/** Una copia pequeña de un dibujo guardado, lista para pintar. Se suelta al dejar de usarla. */
function useMini(id: string | undefined): Imagen | null {
  const [im, pon] = useState<Imagen | null>(null);
  useEffect(() => {
    let vivo = true, mia: ImageBitmap | null = null; pon(null); if (!id) return;
    void leerArchivo(id).then((b) => createImageBitmap(b, { resizeWidth: 720, resizeQuality: 'high' }).catch(() => createImageBitmap(b))).then((m) => { if (!vivo) { m.close(); return; } mia = m; pon({ src: m, w: m.width, h: m.height }); }, () => undefined);
    return () => { vivo = false; mia?.close(); };
  }, [id]);
  return im;
}
/** Los dos o ninguno: un cartel con un dibujo y un boceto se vería roto. */
function usePar(a: string | undefined, b: string | undefined): readonly [Imagen, Imagen] | null { const x = useMini(a), y = useMini(b); return useMemo(() => (x && y ? [x, y] as const : null), [x, y]); }
export function Cartel({ A, B, fijo, clase = '', titulo }: { A: LadoCartel; B: LadoCartel; fijo?: boolean; clase?: string; titulo: string }) {
  const fotos = usePar(A.foto, B.foto), recortes = usePar(A.recorte, B.recorte);
  const r = useLienzo((g, w, h, ms) => pintarCartel(g, w, h, A, B, ms === null ? 0 : (ms / 1000) * 24, fotos, recortes), [A.l, B.l, A.misterio, B.misterio, fotos, recortes], { ...(fijo !== undefined ? { fijo } : {}), prioridad: 1, tope: 1500 });
  return <canvas ref={r} class={`dibujo ${clase}`} role="img" aria-label={titulo} />;
}
