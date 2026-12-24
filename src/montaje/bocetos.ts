// Bocetos de la app como imágenes: miniaturas del guion, guías de pose y fichas de personaje.
import { type Arma, type Luchador, type Plano, type Proyecto, type TipoFondo, TIPOS_FONDO } from '../nucleo/tipos';
import { type Reparto, dibujarPlano, golpeDe } from '../dibujo/escena';
import type { Lugar } from '../dibujo/fondo';
import { hashString, qeuler } from '../dibujo/mates';
import { type Modo, Trazo, Vista } from '../dibujo/trazo';
import { cuerpoDe, dibujarFigura } from '../dibujo/figura';
import { EXPR, semillaDe } from '../dibujo/cabeza';
import { POSES } from '../dibujo/poses';
import { solve } from '../dibujo/pose';
import { Bn } from '../dibujo/esqueleto';
import { pintarCartel } from './cartel';

export const repartoDe = (p: Proyecto): Reparto | null => (p.luchadores ? { A: p.luchadores[0].aspecto, B: p.luchadores[1].aspecto, sA: semillaDe(p.luchadores[0].nombre), sB: semillaDe(p.luchadores[1].nombre) } : null);
export const lugarDe = (p: Proyecto): Lugar => ({ tipo: p.escenario?.tipo ?? 'cantera', hora: p.escenario?.hora ?? 'atardecer', semilla: hashString(p.escenario?.nombre ?? 'x') % 997 });
export const medidas = (p: Pick<Proyecto, 'ajustes'>, lado: number): [number, number] => (p.ajustes.formato === '16:9' ? [lado, Math.round((lado * 9) / 16)] : [Math.round((lado * 9) / 16), lado]);
/** El fotograma que mejor cuenta el plano: justo antes del golpe, o el centro. */
export const clave = (x: Pick<Plano, 'golpe' | 'dur' | 'accion'>): number => { const g = golpeDe(x); return x.accion === 'impacto' ? 0 : g < 0 ? Math.round(x.dur * 0.45) : x.accion === 'explosion' ? Math.min(x.dur - 1, g + 5) : x.accion === 'vuelo' ? Math.max(0, g - 5) : x.accion === 'caida' ? Math.max(0, g - 4) : ['energia', 'tecnica'].includes(x.accion) ? Math.min(x.dur - 1, g + 7) : Math.max(0, g - 1); };
/** Un recuerdo pasa en otra parte, siempre la misma para esa pelea. */
const otroLugar = (l: Lugar): Lugar => { const t: TipoFondo[] = TIPOS_FONDO.filter((x) => x !== l.tipo && x !== 'cielo' && x !== 'estadio'); return { ...l, tipo: t[l.semilla % t.length]!, semilla: l.semilla + 1 }; };
/** El lugar sin nadie: la escena de después, cuando la pelea ya acabó. */
const yaAcabo = (p: Proyecto, x: Plano): boolean => { for (const y of p.planos) { if (y.id === x.id) return false; if (y.accion === 'final') return true; } return false; };
export function pintarBoceto(g: CanvasRenderingContext2D, w: number, h: number, p: Proyecto, x: Plano, f: number, modo: Modo, impacto: 'claro' | 'oscuro' | null = null): void { if (x.accion === 'cartel') { pintarCartel(g, w, h, x, f); return; } const r = repartoDe(p), l = lugarDe(p), ayer = x.tono === 'recuerdo'; if (r) dibujarPlano(g, w, h, x, r, ayer ? otroLugar(l) : l, f, { modo, impacto, quienes: x.accion === 'paisaje' ? (yaAcabo(p, x) ? 'nadie' : ayer ? 'uno' : undefined) : undefined }); }
export const aBlob = (c: HTMLCanvasElement, tipo = 'image/jpeg', q = 0.9): Promise<Blob> => new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo crear la imagen'))), tipo, q));
export const lienzo = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
export async function fotoBoceto(p: Proyecto, x: Plano): Promise<Blob> { const [w, h] = medidas(p, 1280), [c, g] = lienzo(w, h); pintarBoceto(g, w, h, p, x, clave(x), 'color'); return aBlob(c); }

/** Dibuja un luchador suelto en un cuadro. `giro` en grados: 0 de frente, 90 de perfil, 180 de espaldas. */
export function pintarLuchador(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, l: Pick<Luchador, 'aspecto' | 'nombre'>, op: { giro?: number; pose?: keyof typeof POSES; modo?: Modo; fase?: number; cara?: boolean; /** De la cintura para arriba. */ busto?: boolean; halo?: boolean; expr?: keyof typeof EXPR; espejo?: boolean; /** Brazos pegados al cuerpo: cabe más grande. */ prieto?: boolean } = {}): void {
  const { ctx, b } = cuerpoDe(l.aspecto), f = op.fase ?? 0, s = solve(ctx, POSES[op.pose ?? 'firme_viento'], { p: [0, 0, 0], q: qeuler(op.giro ?? 35, 0, 0) }), alto = 1.95 * b.scale;
  g.save(); g.translate(x0, y0); g.beginPath(); g.rect(0, 0, w, h); g.clip(); if (op.espejo) { g.translate(w, 0); g.scale(-1, 1); }
  // La focal se calcula para que el cuerpo (o la cara) llene el cuadro sin salirse.
  const cab = s.pos[Bn.head] ?? [0, 1.6, 0], cerca = !!(op.cara || op.busto), D = cerca ? 3 : 7.2, F = cerca ? (op.busto ? Math.min(h / (1.12 * b.scale), w / (0.95 * b.scale)) : Math.min(h / (0.78 * b.scale), w / (0.72 * b.scale))) * D : Math.min((h * 0.9) / alto, (w * 0.94) / (alto * (op.prieto ? 0.46 : 0.56))) * D, fov = (Math.atan(Math.min(h, w * 0.8) / 2 / F) * 360) / Math.PI;
  const V = new Vista(w, h, cerca ? { ojo: [cab[0], cab[1] + (op.busto ? -0.2 : 0.02) * b.scale, D], mira: [cab[0], cab[1] + (op.busto ? -0.2 : 0.02) * b.scale, 0], fov, giro: 0 } : { ojo: [0, alto * 0.5, D], mira: [0, alto * 0.485, 0], fov, giro: 0 });
  const T = new Trazo(g, op.modo ?? 'color', (F / D) / 330, [-0.5, -0.86], '#14121c', Math.floor(f / 4));
  dibujarFigura(T, V, { asp: l.aspecto, semilla: semillaDe(l.nombre), s, sL: POSES[op.pose ?? 'firme_viento'].sL, sR: POSES[op.pose ?? 'firme_viento'].sR, expr: EXPR[op.expr ?? 'calma'], viento: [-0.1 + Math.sin(f * 0.1) * 0.03, 0.01, 0.03], fase: f, herido: 0, ...(op.halo ? { halo: l.aspecto.aura } : {}) }); g.restore();
}
/** Lo que ocupa cada arma desde la mano: a lo largo y a lo ancho, en metros. */
const TAM: Partial<Record<Arma, [number, number, number, number]>> = { katana: [-0.15, 0.97, -0.05, 0.05], espadon: [-0.2, 1.46, -0.13, 0.13], lanza: [-0.85, 1.42, -0.2, 0.1], baston: [-0.86, 0.91, -0.06, 0.06], dagas: [-0.05, 0.4, -0.04, 0.04], guadana: [-0.8, 1.14, -0.05, 0.74], martillo: [-0.4, 0.98, -0.23, 0.23] };
function pintarArma(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, l: Pick<Luchador, 'aspecto' | 'nombre'>): void {
  const q = TAM[l.aspecto.arma]; if (!q) return; const { ctx } = cuerpoDe(l.aspecto), s = solve(ctx, POSES.firme, { p: [0, 0, 0], q: qeuler(0, 0, 0) }), D = 7.2, F = Math.min((h * 0.84) / (q[1] - q[0]), (w * 0.84) / (q[3] - q[2]), h * 0.62) * D, V = new Vista(w, h, { ojo: [0, 0, D], mira: [0, 0, 0], fov: (Math.atan(Math.min(h, w * 0.8) / 2 / F) * 360) / Math.PI, giro: 0 });
  g.save(); g.translate(x0, y0); g.beginPath(); g.rect(0, 0, w, h); g.clip(); dibujarFigura(new Trazo(g, 'color', F / D / 330, [-0.5, -0.86], '#14121c', 0), V, { asp: l.aspecto, semilla: 1, s, sL: 'puno', sR: 'puno', expr: EXPR.calma, viento: [-0.1, 0.01, 0.03], fase: 0, herido: 0, soloArma: [-(q[2] + q[3]) / 2 - 0.05, -(q[0] + q[1]) / 2, 0] }); g.restore();
}
/** Ficha dibujada por la app: frente, tres cuartos, espalda y cara. El arma va aparte, para que no tape el diseño. */
export function pintarFicha(g: CanvasRenderingContext2D, w: number, h: number, l: Pick<Luchador, 'aspecto' | 'nombre'>, fondo = '#e9e9ec'): void {
  g.fillStyle = fondo; g.fillRect(0, 0, w, h); const arma = l.aspecto.arma !== 'ninguna', a = w * (arma ? 0.2 : 0.235), q = { nombre: l.nombre, aspecto: { ...l.aspecto, arma: 'ninguna' as const } };
  [0, 38, 180].forEach((giro, i) => pintarLuchador(g, w * 0.015 + a * i, 0, a, h, q, { giro, pose: 'firme', prieto: true })); if (arma) pintarArma(g, w * 0.625, 0, w * 0.115, h, l); pintarLuchador(g, w * (arma ? 0.745 : 0.725), h * 0.12, w * (arma ? 0.25 : 0.27), h * 0.74, q, { giro: 30, cara: true });
}
export async function fotoFicha(l: Pick<Luchador, 'aspecto' | 'nombre'>): Promise<Blob> { const [c, g] = lienzo(1280, 720); pintarFicha(g, 1280, 720, l); return aBlob(c); }
