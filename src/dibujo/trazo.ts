// Herramientas de dibujo: cámara, formas básicas y las dos técnicas (lápiz y color).
import { type V3, TAU, clamp, cross, dot, hex, luma, norm, rnds, sub, tint, toHex } from './mates';

export type P2 = [number, number];
export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface Cam { ojo: V3; mira: V3; fov: number; giro: number }
export interface Pt { x: number; y: number; z: number; s: number }

/** Proyección en perspectiva: mundo (metros) → pantalla (píxeles). */
export class Vista {
  readonly r: V3; readonly u: V3; readonly f: V3; readonly F: number;
  constructor(readonly W: number, readonly H: number, readonly cam: Cam) {
    this.f = norm(sub(cam.mira, cam.ojo));
    let r = cross(this.f, [0, 1, 0]);
    if (Math.hypot(r[0], r[1], r[2]) < 1e-4) r = [1, 0, 0];
    this.r = norm(r); this.u = cross(this.r, this.f);
    this.F = (Math.min(H, W * 0.8) / 2) / Math.tan((cam.fov * Math.PI) / 360);
  }
  p(v: V3): Pt {
    const d = sub(v, this.cam.ojo), z = Math.max(0.05, dot(d, this.f)), s = this.F / z;
    return { x: this.W / 2 + dot(d, this.r) * s, y: this.H / 2 - dot(d, this.u) * s, z, s };
  }
  /** Dirección del mundo vista desde la cámara: x derecha, y arriba, z hacia la cámara. */
  dir(v: V3): V3 { return [dot(v, this.r), dot(v, this.u), -dot(v, this.f)]; }
  /** Altura del horizonte en pantalla. */
  get horizonte(): number { return this.H / 2 + (this.f[1] / Math.max(0.08, Math.hypot(this.f[0], this.f[2]))) * this.F; }
  /** Posición horizontal de un punto lejano según su rumbo (radianes; 0 = +Z, positivo hacia +X). */
  rumbo(az: number): { x: number; ve: boolean } {
    const d: V3 = [Math.sin(az), 0, Math.cos(az)], z = dot(d, this.f);
    return { x: this.W / 2 + (dot(d, this.r) / Math.max(0.02, z)) * this.F, ve: z > 0.12 };
  }
}

export interface Tono { base: string; sombra: string; luz: string }
const cache = new Map<string, Tono>();
export function tono(c: string): Tono {
  let t = cache.get(c);
  if (!t) {
    // Sombra de celuloide: fría y algo violeta; los colores claros se oscurecen menos.
    const k = hex(c), y = luma(k), q = clamp((y - 0.5) / 0.38), o = clamp((0.2 - y) / 0.2) * 0.1;
    const m = (a: number, b: number) => a + (b - a) * q - o;
    t = { base: c, sombra: toHex([k[0] * m(0.68, 0.79), k[1] * m(0.6, 0.76), k[2] * m(0.75, 0.88)]), luz: toHex(tint(k, y < 0.16 ? 0.5 : 0.8)) };
    if (cache.size > 600) cache.clear();
    cache.set(c, t);
  }
  return t;
}

const pieles = new Map<string, Tono>();
/** La piel sombrea hacia un rosado apagado, no hacia el naranja. */
export function tonoPiel(c: string): Tono {
  let t = pieles.get(c);
  if (!t) {
    const k = hex(c), o = luma(k) < 0.42 ? 0.06 : 0;
    t = { base: c, sombra: toHex([k[0] * (0.88 - o), k[1] * (0.7 - o), k[2] * (0.74 - o)]), luz: toHex(tint(k, 0.6)) };
    if (pieles.size > 200) pieles.clear();
    pieles.set(c, t);
  }
  return t;
}

export type Modo = 'color' | 'lapiz';

let trama: { c: HTMLCanvasElement | OffscreenCanvas; k: string } | undefined;
/** Rayado de lápiz para las sombras. */
function rayado(g: Ctx, color: string, paso: number): CanvasPattern | string {
  const k = color + paso;
  if (!trama || trama.k !== k) {
    const n = Math.max(6, Math.round(paso * 4));
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(n, n) : Object.assign(document.createElement('canvas'), { width: n, height: n });
    const q = c.getContext('2d') as Ctx | null;
    if (!q) return color;
    q.strokeStyle = color; q.lineWidth = Math.max(0.8, paso * 0.26); q.globalAlpha = 0.6;
    for (let i = -1; i <= 8; i++) { q.beginPath(); q.moveTo(i * paso, n + 1); q.lineTo(i * paso + n + 1, -1); q.stroke(); }
    trama = { c, k };
  }
  return g.createPattern(trama.c, 'repeat') ?? color;
}

/** Un lienzo con técnica: rellena, sombrea y entinta igual en todas las piezas. */
export class Trazo {
  /** Si está puesto, todo se dibuja como silhueta plana de ese color. */
  silueta: string | null = null;
  constructor(readonly g: Ctx, readonly modo: Modo, readonly esc: number, readonly luz: P2 = [-0.5, -0.86], readonly tinta = '#14121c', readonly boil = 0) {}

  /** Grosor de línea en píxeles para una pieza a escala `s` (px por metro). */
  linea(s: number, k = 1): number { return clamp(s * 0.0105 * k, 0.9 * this.esc, 7.5 * this.esc) * (this.modo === 'lapiz' ? 0.72 : 1); }

  contorno(ps: readonly Path2D[], w: number, color = this.tinta): void {
    const g = this.g;
    if (this.silueta) return;
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (this.modo === 'lapiz') {
      g.strokeStyle = '#34406e'; g.lineWidth = w * 2;
      g.globalAlpha = 0.9; for (const p of ps) g.stroke(p);
      g.globalAlpha = 0.35; g.save(); g.translate(w * 0.9, -w * 0.7); g.lineWidth = w * 1.1; for (const p of ps) g.stroke(p); g.restore();
      g.globalAlpha = 1;
    } else { g.strokeStyle = color; g.lineWidth = w * 2; for (const p of ps) g.stroke(p); }
  }
  relleno(ps: readonly Path2D[], color: string): void {
    const g = this.g;
    if (this.silueta) { g.fillStyle = this.silueta; for (const p of ps) g.fill(p); return; }
    if (this.modo === 'lapiz') {
      g.fillStyle = '#fdfdfb'; for (const p of ps) g.fill(p);
      g.globalAlpha = 0.2; g.fillStyle = color; for (const p of ps) g.fill(p); g.globalAlpha = 1;
    } else { g.fillStyle = color; for (const p of ps) g.fill(p); }
  }
  /** Sombra cel: la parte de la forma que queda del lado contrario a la luz. Con `eje`, la sombra corre a lo largo de la pieza. */
  sombra(p: Path2D, color: string, off: number, eje?: P2): void {
    if (this.silueta) return;
    const g = this.g, m = new Path2D();
    let dx = this.luz[0], dy = this.luz[1];
    if (eje) { const l = Math.hypot(eje[0], eje[1]) || 1; let nx = -eje[1] / l, ny = eje[0] / l; if (nx * dx + ny * dy < 0) { nx = -nx; ny = -ny; } dx = nx; dy = ny; }
    m.rect(-1e4, -1e4, 3e4, 3e4);
    m.addPath(p, new DOMMatrix([1, 0, 0, 1, dx * off, dy * off]));
    g.save(); g.clip(p);
    g.fillStyle = this.modo === 'lapiz' ? rayado(g, '#7f8cb8', 5 * this.esc) : color;
    g.fill(m, 'evenodd'); g.restore();
  }
  /** Pieza completa: tinta, relleno y sombra. */
  pieza(ps: readonly Path2D[], color: string, w: number, off: number, piel = false): void {
    const t = piel ? tonoPiel(color) : tono(color);
    this.contorno(ps, w); this.relleno(ps, t.base);
    if (off > 0.6) for (const p of ps) this.sombra(p, t.sombra, off);
  }
  /** Trazo suelto de tinta (pliegues, rasgos). */
  raya(p: Path2D, w: number, color = this.tinta): void {
    if (this.silueta) return;
    const g = this.g; g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = this.modo === 'lapiz' && color === this.tinta ? '#34406e' : color; g.lineWidth = w; g.stroke(p);
  }
  mancha(p: Path2D, color: string, alfa = 1): void {
    if (this.silueta) return;
    const g = this.g; g.globalAlpha = this.modo === 'lapiz' ? alfa * 0.55 : alfa; g.fillStyle = color; g.fill(p); g.globalAlpha = 1;
  }
}

// ---------- formas ----------

/** Extremidad: cápsula cónica con un poco de músculo a cada lado. */
export function limbo(a: P2, ra: number, b: P2, rb: number, bulto = 0): Path2D {
  const p = new Path2D(), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
  if (d < Math.abs(ra - rb) + 0.5) { const m = ra > rb ? a : b; p.arc(m[0], m[1], Math.max(ra, rb), 0, TAU); return p; }
  const an = Math.atan2(dy, dx), k = Math.acos(clamp((ra - rb) / d, -1, 1));
  const at = (c: P2, r: number, t: number): P2 => [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r];
  const a1 = at(a, ra, an + k), b1 = at(b, rb, an + k), b2 = at(b, rb, an - k), a2 = at(a, ra, an - k);
  const n1: P2 = [Math.cos(an + k), Math.sin(an + k)], n2: P2 = [Math.cos(an - k), Math.sin(an - k)];
  const cur = (s: P2, e: P2, n: P2, t: number) => {
    if (bulto <= 0) p.lineTo(e[0], e[1]);
    else p.quadraticCurveTo(s[0] + (e[0] - s[0]) * t + n[0] * bulto, s[1] + (e[1] - s[1]) * t + n[1] * bulto, e[0], e[1]);
  };
  p.moveTo(a1[0], a1[1]); cur(a1, b1, n1, 0.4);
  p.arc(b[0], b[1], rb, an + k, an - k, true);
  cur(b2, a2, n2, 0.6);
  p.arc(a[0], a[1], ra, an - k, an + k, true);
  p.closePath();
  return p;
}

export function casco(ps: readonly P2[]): P2[] {
  const s = [...ps].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (s.length < 3) return s;
  const cr = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: P2[] = [], hi: P2[] = [];
  for (const p of s) { while (lo.length > 1 && cr(lo[lo.length - 2]!, lo[lo.length - 1]!, p) <= 0) lo.pop(); lo.push(p); }
  for (let i = s.length - 1; i >= 0; i--) { const p = s[i]!; while (hi.length > 1 && cr(hi[hi.length - 2]!, hi[hi.length - 1]!, p) <= 0) hi.pop(); hi.push(p); }
  lo.pop(); hi.pop();
  return lo.concat(hi);
}

export function poli(ps: readonly P2[], cerrar = true): Path2D {
  const p = new Path2D();
  ps.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
  if (cerrar) p.closePath();
  return p;
}
/** Curva suave que pasa por los puntos (Catmull-Rom). */
export function curva(ps: readonly P2[], cerrar = false, p = new Path2D()): Path2D {
  const n = ps.length; if (n < 2) return p;
  const at = (i: number): P2 => (cerrar ? ps[((i % n) + n) % n]! : ps[clamp(i, 0, n - 1)]!);
  p.moveTo(ps[0]![0], ps[0]![1]);
  for (let i = 0; i < (cerrar ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (cerrar) p.closePath();
  return p;
}
/** Polígono con esquinas redondeadas por puntos medios. */
export function blando(ps: readonly P2[]): Path2D {
  const p = new Path2D(), n = ps.length; if (n < 3) return poli(ps);
  const m = (i: number): P2 => { const a = ps[i % n]!, b = ps[(i + 1) % n]!; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const s = m(n - 1); p.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const e = m(i); p.quadraticCurveTo(ps[i]![0], ps[i]![1], e[0], e[1]); }
  p.closePath(); return p;
}
export function circulo(x: number, y: number, r: number): Path2D { const p = new Path2D(); p.arc(x, y, Math.max(0, r), 0, TAU); return p; }
export function elipse(x: number, y: number, rx: number, ry: number, rot = 0): Path2D { const p = new Path2D(); p.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); return p; }

/** Temblor de línea: cada pocos dibujos los puntos se mueven una pizca, como al redibujar a mano. */
export const pulso = (boil: number, id: number, amp: number): P2 => [rnds(boil, id, 7) * amp, rnds(boil, id, 11) * amp];
