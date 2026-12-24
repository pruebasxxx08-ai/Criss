// Escena: convierte un plano del guion en animación dibujada, fotograma a fotograma.
import type { Accion, Aspecto, Camara, Elemento, Encuadre, Lado, Plano } from '../nucleo/tipos';
import { type Expr, EXPR } from './cabeza';
import { type EaseName, type Q4, type V3, TAU, add, clamp, ease, lerp, mix3, noise1, qeuler, qmul, rnd, rnds, smooth } from './mates';
import * as E from './efectos';
import { Bn } from './esqueleto';
import { cuerpoDe, dibujarFigura } from './figura';
import { LUCES, type Lugar, type Luz, colorPolvo, colorRoca, conSuelo, dibujarFondo, mezcla, salpica, tinte } from './fondo';
import { type Pose, type Reach, type Solved, blendPose, solve } from './pose';
import { ESPEJO, POSES, type PoseId } from './poses';
import { type Ctx, type Modo, type P2, Trazo, Vista, casco, elipse, poli } from './trazo';

export interface Reparto { A: Aspecto; B: Aspecto; sA: number; sB: number }
export type PlanoDibujo = Pick<Plano, 'id' | 'quien' | 'accion' | 'encuadre' | 'camara' | 'dur' | 'golpe' | 'efectos' | 'sonidos' | 'dialogo'> & Partial<Pick<Plano, 'descripcion' | 'imagenEn'>>;
/** Lo que se ve en un detalle: un pie si el texto habla de pasos; si no, la mano con su arma. */
const DE_PIE = /\b(foot|feet|boots?|shoes?|heels?|toes?|pie|pies|botas?|pisadas?|pasos?|talón|suela)\b/i;
export interface OpEscena { modo: Modo; /** Fotograma de impacto dibujado en silueta. */ impacto?: 'claro' | 'oscuro' | null; /** El lugar solo, sin nadie, o con quien lleva el plano nada más. */ quienes?: 'nadie' | 'uno' | undefined }

type Col = [string, string, string];
interface Est {
  ver: boolean; p: V3; yaw: number; gira?: Q4; pose: Pose; expr: Expr; aura: number; viento: V3; herido: number; suelta: boolean;
  alcanza?: (otro: Solved) => Reach[]; fantasmas?: Solved[]; estela?: V3[]; brillo: number;
}
interface Kit { T: Trazo; V: Vista; W: number; H: number; f: number; a: Est; d: Est; sa: Solved; sd: Solved; col: Col; cold: Col; L: Luz; lugar: Lugar; en: (v: V3) => P2; esc: number }
type Pinta = (k: Kit) => void;
interface Toma { a: Est; d: Est; foco: V3; solo: Lado | null; mira?: V3; dist?: number; az?: number; el?: number; fuerza?: Encuadre; fondo: 'lugar' | 'velocidad'; antes: Pinta[]; luego: Pinta[]; golpe: number; /** Parte del cuerpo que llena el cuadro en un detalle. */ parte?: number }

const PORDEF: Partial<Record<Accion, number>> = { choque: 0.42, punetazo: 0.36, patada: 0.38, gancho: 0.38, rafaga: 0.7, tajo: 0.4, bloqueo: 0.36, esquiva: 0.36, vuelo: 0.55, energia: 0.42, explosion: 0.18, aire: 0.45, caida: 0.4, tecnica: 0.5, carga: 0.55, impacto: 0 };
/** Fotograma del golpe del plano, o el que corresponde a la acción si el guion no lo marcó. */
export function golpeDe(p: Pick<Plano, 'golpe' | 'dur' | 'accion'>): number {
  if (p.golpe >= 0) return Math.min(p.golpe, p.dur - 1);
  const k = PORDEF[p.accion]; return k === undefined ? -1 : Math.round(p.dur * k);
}

const viveza = (f: number, k = 1): V3 => [Math.sin(f * 0.13) * 0.03 * k, 0, 0];

export function dibujarPlano(g: Ctx, W: number, H: number, plano: PlanoDibujo, rep: Reparto, lugar0: Lugar, f: number, op: OpEscena): void {
  const L = LUCES[lugar0.hora], esc = Math.min(W, H * 1.25) / 1000, dur = Math.max(1, plano.dur);
  const ata = plano.quien, s = ata === 'A' ? 1 : -1, aspA = bano(rep[ata], L), aspD = bano(rep[ata === 'A' ? 'B' : 'A'], L);
  const sem = ata === 'A' ? [rep.sA, rep.sB] : [rep.sB, rep.sA];
  const ka = cuerpoDe(aspA), kd = cuerpoDe(aspD), col = E.coloresDe(aspA.elemento, rep[ata].aura), cold = E.coloresDe(aspD.elemento, rep[ata === 'A' ? 'B' : 'A'].aura);
  const h = golpeDe(plano), idn = numero(plano.id);
  const lugar = lugar0;

  // Tiempo con parada en el golpe: el impacto pesa porque el dibujo se queda quieto un instante.
  const par = h >= 0 && dur > 20 ? 3 : 0; let u = f; if (par && f > h) u = f < h + par ? h + 0.001 : f - par;
  if (plano.efectos.includes('lento') && h >= 0 && f < h) u = h - (h - f) * lerp(0.55, 1, smooth((h - f) / Math.max(1, h)));
  const t = clamp(u / dur), tg = u - h; // fotogramas desde el golpe

  const ps = (id: PoseId, dex: boolean) => (dex ? POSES : ESPEJO)[id];
  const claves = (ks: [number, PoseId, EaseName?][], dex: boolean, x = u): Pose => {
    let i = 0; while (i < ks.length - 1 && x >= ks[i + 1]![0]) i++;
    const a = ks[i]!, b = ks[i + 1]; if (!b) return ps(a[1], dex);
    const q = clamp((x - a[0]) / Math.max(0.001, b[0] - a[0])), e = ease[b[2] ?? 'io'](q);
    return blendPose(ps(a[1], dex), ps(b[1], dex), { body: e, arms: e, legs: e, head: ease.out(q) }, q);
  };
  const arm = (a: Aspecto) => a.arma !== 'ninguna' && a.arma !== 'dagas';
  const gua = (a: Aspecto): PoseId => (arm(a) ? 'guardia_arma' : 'guardia');
  const est = (quien: 'a' | 'd', x: number, pose: Pose, o: Partial<Est> = {}): Est => ({ ver: true, p: [x, 0, 0], yaw: (quien === 'a' ? 90 : -90) * s, pose, expr: EXPR.furia, aura: 0, viento: add([-0.07 * s, 0, 0.01], viveza(f)), herido: 0, suelta: false, brillo: 0, ...o });
  const Ka = (ks: [number, PoseId, EaseName?][], x = u) => claves(ks, ata === 'A', x), Kd = (ks: [number, PoseId, EaseName?][], x = u) => claves(ks, ata !== 'A', x);
  const mano = (S: Solved, dex: boolean): V3 => S.pos[dex ? Bn.handR : Bn.handL]!;
  const cara = (S: Solved): V3 => add(S.pos[Bn.head]!, [-0.06 * s, 0.1, 0.02]);
  const mia = ata === 'A';
  const hacia = (pt: (o: Solved) => V3, w: number) => (o: Solved): Reach[] => [{ hand: mia ? 'R' : 'L', at: add(pt(o), [-0.1 * s * ka.b.scale, 0, 0]), w }];
  const pol = colorPolvo[lugar.tipo], roc = tinte(colorRoca[lugar.tipo], L), polS = mezcla(pol, L.nubeS, 0.45);
  const polvareda = (p: V3, r: number, x: number, d: number, sm: number, n = 9, dir = 0): Pinta => (k) => { if (conSuelo(k.lugar.tipo)) E.polvo(k.T, k.V, p, r, x / d, sm, tinte(pol, L), polS, n, dir); };
  const piedras = (p: V3, x: number, n = 14, fu = 1, dir = 0, sm = 5): Pinta => (k) => E.escombros(k.T, k.V, p, x / 24, sm + idn, roc, n, fu, dir);
  const golpazo = (p: (k: Kit) => V3, r: number, dir = 0, c: 'a' | 'd' = 'a'): Pinta => (k) => { const v = p(k), q = k.V.p(v), z = q.s * r; E.impacto(k.T, q.x, q.y, z * 0.85, tg / 8, idn + Math.floor(tg / 2), c === 'a' ? k.col : k.cold, dir); E.chispas(k.T, q.x, q.y, z * 2.4, tg / 14, idn, c === 'a' ? k.col : k.cold, 20); };
  const focoLineas = (p: (k: Kit) => V3, a0: number, a1: number): Pinta => (k) => { if (tg < a0 || tg > a1) return; const q = k.V.p(p(k)); E.lineasFoco(k.T, k.W, k.H, q.x, q.y, Math.min(k.W, k.H) * 0.42, f, k.L.noche ? '#dfe7ff' : '#1a1724'); };

  // ---------- plantillas por acción ----------
  const toma = ((): Toma => {
    const base: Omit<Toma, 'a' | 'd'> = { foco: [0, 1.15, 0], solo: null, fondo: 'lugar', antes: [], luego: [], golpe: h };
    const vel = plano.efectos.includes('velocidad');
    switch (plano.accion) {
      case 'paisaje': return { ...base, a: est('a', -4.6 * s, Ka([[0, 'firme_viento']])), d: est('d', 4.6 * s, Kd([[0, 'firme_viento']])), foco: [0, 3.1, 0], dist: 15, el: -8, az: 0, fuerza: 'general' };
      case 'presentacion': {
        const p: PoseId = arm(aspA) ? 'hombro' : idn % 3 === 0 ? 'cruzados' : idn % 3 === 1 ? 'firme_viento' : 'guardia';
        return { ...base, a: est('a', 0, Ka([[0, p]]), { expr: aspA.mirada === 'vivo' ? EXPR.burla : EXPR.calma, aura: plano.efectos.includes('aura') ? 0.25 + 0.5 * smooth(t) : 0, viento: [-0.16 * s + Math.sin(f * 0.1) * 0.03, 0.02, 0.05] }), d: est('d', 5 * s, Kd([[0, 'firme']]), { ver: false }), foco: [0, 1.05, 0], solo: ata };
      }
      case 'mirada': return { ...base, a: est('a', 0, Ka([[0, 'guardia']]), { expr: { ...EXPR.furia, boca: 'cerrada', ojos: f < 5 ? 0.35 + f * 0.13 : 0.92, mirar: [0.15 * s, 0] }, aura: plano.efectos.includes('aura') ? 0.7 : 0 }), d: est('d', 4 * s, Kd([[0, 'guardia']]), { ver: false }), solo: ata, fondo: vel ? 'velocidad' : 'lugar', fuerza: ['primer', 'medio', 'detalle'].includes(plano.encuadre) ? plano.encuadre : 'detalle' };
      case 'detalle': {
        const pie = DE_PIE.test(plano.imagenEn || plano.descripcion || ''), corre = pie && plano.efectos.includes('velocidad'), p: PoseId = corre ? 'embestida' : pie ? 'firme' : arm(aspA) ? 'guardia_arma' : 'guardia';
        return { ...base, a: est('a', 0, Ka([[0, p]]), { aura: plano.efectos.includes('aura') ? 0.5 : 0, viento: [-0.12 * s + Math.sin(f * 0.12) * 0.04, 0.02, 0.03] }), d: est('d', 5 * s, Kd([[0, 'firme']]), { ver: false }), solo: ata, fuerza: 'detalle', parte: pie ? (mia ? Bn.footR : Bn.footL) : mia ? Bn.handR : Bn.handL, dist: pie ? 0.95 : 0.72 };
      }
      case 'impacto': return { ...base, a: est('a', -0.5 * s, Ka([[0, 'puno']]), { expr: EXPR.grito, viento: [-0.4 * s, 0.05, 0], alcanza: hacia(cara, 1) }), d: est('d', 0.52 * s, Kd([[0, 'golpe_cara']]), { expr: EXPR.dolor, viento: [-0.3 * s, 0.05, 0] }), foco: [0.1 * s, 1.3, 0], fuerza: 'medio' };
      case 'cartel': return { ...base, a: est('a', 0, Ka([[0, 'firme']]), { ver: false }), d: est('d', 0, Kd([[0, 'firme']]), { ver: false }) };
      case 'guardia': { const m = Math.sin(f * 0.22) * 0.05, dx = 1.35 - 0.12 * smooth(t); return { ...base, a: est('a', (-dx + m) * s, Ka([[0, gua(aspA)]])), d: est('d', (dx + Math.sin(f * 0.19 + 1) * 0.05) * s, Kd([[0, gua(aspD)]])) }; }
      case 'carga': {
        const p = est('a', 0, Ka([[0, 'carga'], [h - 5, 'carga', 'io'], [h, 'carga_alta', 'back'], [dur, 'carga_alta']]), { expr: tg < 0 ? EXPR.esfuerzo : EXPR.grito, aura: tg < 0 ? 0.35 + 0.55 * smooth(u / Math.max(1, h)) : 1.25, viento: [0, 0.35 + 0.1 * Math.sin(f * 0.7), 0] });
        return { ...base, a: p, d: est('d', 5 * s, Kd([[0, 'firme']]), { ver: false }), foco: [0, 1.1, 0], solo: ata, antes: [flotan(8, roc, idn), (k) => E.onda(k.T, k.V, [0, 0.03, 0], 4.6, tg / 16, k.col[1]), (k) => { for (let i = 0; i < 2; i++) E.onda(k.T, k.V, [0, 0.03, 0], 2.4, ((f + i * 9) % 18) / 18, k.col[1]); }], luego: [descargas('a', 1), focoLineas((k) => k.sa.pos[Bn.chest]!, 0, 12), polvareda([0, 0, 0.3], 1.9, tg, 22, idn)] };
      }
      case 'carrera': {
        const x = (-5.4 + (u / 24) * 6.6) * s, c = (u % 12) / 12, dos = c < 0.5;
        const p = Ka([[0, dos ? 'carrera_a' : 'carrera_b'], [6, dos ? 'carrera_b' : 'carrera_a']], (c * 12) % 6);
        return { ...base, a: est('a', x, p, { p: [x, Math.abs(Math.sin(c * TAU)) * 0.07, 0], viento: [-0.46 * s, 0.03, 0.02], suelta: true, aura: plano.efectos.includes('aura') ? 0.6 : 0, estela: vel ? [[-0.55 * s, 0, 0], [-1.1 * s, 0, 0]] : [] }), d: est('d', 9 * s, Kd([[0, 'guardia']]), { ver: false }), foco: [x + 0.25 * s, 1, 0], solo: ata, az: 14 * s, antes: vel ? [(k) => E.lineasVelocidad(k.T, k.W, k.H, 0, Math.floor(f / 2), k.col, false, 0.8)] : [], luego: [0, 1, 2, 3].map((i) => { const j = Math.floor(u / 6) - i, xx = (-5.4 + (j * 6 / 24) * 6.6) * s; return polvareda([xx - 0.2 * s, 0, 0.1], 0.55, j >= 0 ? u - j * 6 : -1, 20, j, 6, -0.5 * s); }) };
      }
      case 'choque': {
        const q = clamp(u / Math.max(1, h)), xs = tg < 0 ? lerp(3.9, 0.72, ease.in(q)) : 0.72 + 1.5 * ease.out3(clamp((tg - 9) / 14)), tie = tg >= 0 && tg < 9 ? rnds(f, 3) * 0.025 : 0, wa = smooth((tg + 4) / 4) * (1 - smooth((tg - 9) / 4)), pt = (): V3 => [0, 1.32, 0];
        const g1: PoseId = arm(aspA) ? 'tajo_alto' : 'puno', g2: PoseId = arm(aspD) ? 'tajo_alto' : 'puno';
        const reach = (w: number, lado: 1 | -1, dex: boolean, conArma: boolean) => (): Reach[] => [{ hand: dex ? 'R' : 'L', at: add(pt(), [-lado * (conArma ? 0.34 : 0.08), conArma ? -0.12 : 0, 0.02]), w }];
        return { ...base, a: est('a', (-xs + tie) * s, Ka([[0, 'embestida'], [h - 5, 'embestida'], [h, g1, 'snap'], [h + 9, g1], [h + 15, gua(aspA)]]), { suelta: tg < -3, p: [(-xs + tie) * s, tg < -3 ? 0.12 : 0, 0], viento: [-0.5 * s * (tg < 0 ? 1 : 0.4), 0.05, 0], aura: 0.75, expr: EXPR.grito, alcanza: reach(wa, s as 1, mia, arm(aspA)) }), d: est('d', (xs + tie) * s, Kd([[0, 'embestida'], [h - 5, 'embestida'], [h, g2, 'snap'], [h + 9, g2], [h + 15, gua(aspD)]]), { suelta: tg < -3, p: [(xs + tie) * s, tg < -3 ? 0.12 : 0, 0], viento: [0.5 * s * (tg < 0 ? 1 : 0.4), 0.05, 0], aura: 0.75, expr: EXPR.grito, alcanza: reach(wa, -s as 1, !mia, arm(aspD)) }), foco: [0, 1.2, 0], dist: tg < 0 ? lerp(1.35, 1, q) : 1, antes: [focoLineas(pt, -1, 10), (k) => E.onda(k.T, k.V, pt(), 4.4, tg / 15, '#ffffff', true)], luego: [golpazo(pt, 0.42), (k) => { if (tg >= 0 && tg < 12) { const c = k.en(pt()); for (let i = 0; i < 6; i++) { const a = rnd(i, f) * TAU, r = k.esc * (170 + rnd(i, f, 2) * 200); E.relampago(k.T, c, [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r], 5 * k.esc, f * 7 + i, i % 2 ? k.col : k.cold); } } }, polvareda([0, 0, 0.2], 2.6, tg, 26, idn, 12), piedras([0, 0, 0], tg, 16, 1)] };
      }
      case 'punetazo': case 'patada': case 'gancho': {
        const g1 = plano.accion, D0 = (g1 === 'patada' ? 1.02 : g1 === 'gancho' ? 1.0 : 0.94) * ((ka.b.scale + kd.b.scale) / 2), q = clamp((u - (h - 10)) / 8), xa = lerp(-1.9, -D0 * 0.5, ease.io(q)), lej = Math.max(0, tg - 3) / 24;
        const kA: Record<typeof g1, [PoseId, PoseId]> = { punetazo: ['puno_carga', 'puno'], patada: ['patada_carga', 'patada'], gancho: ['gancho_carga', 'gancho'] }, [c1, c2] = kA[g1];
        const sube = g1 === 'gancho' ? 5.2 : 1.9, vx = g1 === 'gancho' ? 1.3 : 4.8, y = Math.max(0, sube * lej - 4.4 * lej * lej), xd = D0 * 0.5 + (tg > 0 ? 0.1 * Math.min(1, tg / 3) : 0) + vx * lej;
        const pt = (k: Kit): V3 => (g1 === 'patada' ? mix3(k.sd.pos[Bn.spine]!, k.sd.pos[Bn.chest]!, 0.5) : add(k.sd.pos[Bn.head]!, [-0.1 * s, g1 === 'gancho' ? 0.02 : 0.09, 0.04]));
        const fr: PoseId = g1 === 'patada' ? 'golpe_vientre' : 'golpe_cara', w = smooth((tg + 3) / 3) * (1 - smooth((tg - 4) / 4));
        return { ...base, a: est('a', xa * s, Ka([[0, gua(aspA)], [h - 9, gua(aspA)], [h - 4, c1], [h, c2, 'snap'], [h + 9, c2], [h + 18, gua(aspA)]]), { expr: tg < -3 ? EXPR.furia : EXPR.grito, viento: [-0.28 * s, 0.03, 0], aura: plano.efectos.includes('aura') ? 0.7 : 0, ...(g1 === 'patada' ? {} : { alcanza: hacia((o) => (g1 === 'gancho' ? add(o.pos[Bn.head]!, [0, -0.04, 0.02]) : cara(o)), w) }), estela: tg > -9 && tg < 0 && vel ? [[-0.4 * s, 0, 0]] : [] }),
          d: est('d', xd * s, Kd([[0, gua(aspD)], [h - 1, gua(aspD)], [h + 1.5, fr, 'snap'], [h + 5, fr], [h + 11, 'volando']]), { p: [xd * s, y, 0], suelta: tg > 5, expr: tg < 0 ? EXPR.sorpresa : EXPR.dolor, herido: tg < 0 ? 0.1 : 0.6, viento: [tg > 0 ? -0.3 * s : 0.06 * s, 0.05, 0], ...(g1 === 'gancho' && tg > 4 ? { gira: qeuler(0, -Math.min(50, (tg - 4) * 4), 0) } : {}) }),
          foco: [((xa + Math.min(xd, 2.1)) / 2) * s, 1.25 + (g1 === 'gancho' ? y * 0.5 : 0), 0], fondo: vel && tg >= -1 && tg < 7 ? 'velocidad' : 'lugar', antes: [focoLineas(pt, 0, 7)], luego: [golpazo(pt, g1 === 'gancho' ? 0.34 : 0.32, s > 0 ? 0 : Math.PI), polvareda([xa * s, 0, 0.2], 1.1, tg, 18, idn, 7, -0.3 * s)] };
      }
      case 'rafaga': {
        const paso = Math.floor(f / 2), izq = paso % 2 === 0, fin = tg >= 0; const xa = -0.5, tie = rnds(f, 5) * 0.03, xd = 0.52 + (fin ? 3.6 * (tg / 24) : 0.2 * t) + tie, y = fin ? Math.max(0, 1.4 * (tg / 24) - 3 * (tg / 24) ** 2) : 0;
        const po = fin ? Ka([[h, 'puno'], [h + 10, 'puno'], [h + 18, gua(aspA)]]) : Ka([[0, izq ? 'directo_izq' : 'puno']]);
        const R0 = { p: [xa * s, 0, 0] as V3, q: qeuler(90 * s, 0, 0) }, fa = fin ? [] : [0, 1, 2].map((i) => solve(ka.ctx, Ka([[0, (i + paso) % 2 ? 'puno' : 'directo_izq']]), R0, [{ hand: 'L', at: [(xd - 0.12) * s, 1.05 + rnd(f, i) * 0.6, rnds(f, i, 2) * 0.2], w: 1 }, { hand: 'R', at: [(xd - 0.12) * s, 1.05 + rnd(f, i, 3) * 0.6, rnds(f, i, 4) * 0.2], w: 1 }]));
        return { ...base, a: est('a', xa * s, po, { expr: EXPR.grito, viento: [-0.3 * s, 0.04, 0], fantasmas: fa, aura: 0.4, ...(fin ? { alcanza: hacia(cara, 1 - smooth((tg - 4) / 4)) } : {}) }), d: est('d', xd * s, fin ? Kd([[h, 'bloqueo'], [h + 1.5, 'golpe_cara', 'snap'], [h + 5, 'golpe_cara'], [h + 11, 'volando']]) : Kd([[0, 'bloqueo']]), { p: [xd * s, y, 0], suelta: tg > 5, expr: fin ? EXPR.dolor : EXPR.esfuerzo, herido: 0.4 }), foco: [0.05 * s, 1.25, 0], fondo: 'velocidad', luego: [(k) => { if (!fin) for (let i = 0; i < 3; i++) { const q = k.V.p([(xd - 0.14) * s, 1 + rnd(paso, i, 7) * 0.7, 0.16 + rnd(paso, i, 8) * 0.2]); E.impacto(k.T, q.x, q.y, q.s * 0.14, ((f % 2) + i * 0.6) / 4, paso * 3 + i, k.col, 0); } }, golpazo((k) => cara(k.sd), 0.36, s > 0 ? 0 : Math.PI)] };
      }
      case 'tajo': {
        const cho = plano.sonidos.includes('choque_metal') || plano.efectos.includes('chispas'), xa = lerp(-1.8, -0.72, ease.io(clamp((u - (h - 10)) / 9))), xd = 0.62 + (cho ? 0.5 * ease.out3(clamp(tg / 14)) : tg > 3 ? 2.6 * ((tg - 3) / 24) : 0);
        const pt = (k: Kit): V3 => (cho ? mix3(mano(k.sd, !mia), k.sd.pos[Bn.head]!, 0.4) : k.sd.pos[Bn.chest]!);
        return { ...base, a: est('a', xa * s, Ka([[0, gua(aspA)], [h - 11, gua(aspA)], [h - 4, 'tajo_carga'], [h, 'tajo', 'snap'], [h + 10, 'tajo'], [h + 20, gua(aspA)]]), { expr: tg < -2 ? EXPR.furia : EXPR.grito, viento: [-0.3 * s, 0.04, 0], brillo: clamp(1 - Math.abs(tg) / 9), aura: plano.efectos.includes('aura') ? 0.7 : 0 }), d: est('d', xd * s, cho ? Kd([[0, gua(aspD)], [h - 5, gua(aspD)], [h - 1, arm(aspD) ? 'bloqueo_arma' : 'bloqueo', 'snap'], [h + 12, arm(aspD) ? 'bloqueo_arma' : 'bloqueo'], [h + 20, gua(aspD)]]) : Kd([[0, gua(aspD)], [h, gua(aspD)], [h + 2, 'golpe_vientre', 'snap'], [h + 8, 'golpe_vientre'], [h + 16, 'rodilla']]), { expr: tg < 0 ? EXPR.sorpresa : cho ? EXPR.esfuerzo : EXPR.dolor, herido: cho ? 0.2 : 0.7 }), foco: [((xa + xd) / 2) * s, 1.2, 0], antes: [focoLineas(pt, 0, 6)], luego: [(k) => { const c = k.a.p[0], P = (x: number, y: number): P2 => k.en([c + x * s * ka.b.scale, y * ka.b.scale, 0.3]); E.tajo(k.T, P(-0.35, 2.35), P(1.95, 2.35), P(1.15, 0.25), k.V.p(k.a.p).s * 0.2, (tg + 3) / 13, k.col); }, golpazo(pt, cho ? 0.26 : 0.34, s > 0 ? 0.5 : Math.PI - 0.5)] };
      }
      case 'bloqueo': {
        const xa = lerp(-1.8, -0.46, ease.io(clamp((u - (h - 9)) / 8))) + 0.7 * ease.out3(clamp((tg - 2) / 16)), xd = 0.5 + 0.95 * ease.out3(clamp((tg - 1) / 18)), pt = (k: Kit): V3 => mix3(mano(k.sd, true), mano(k.sd, false), 0.5), kk = arm(aspA);
        return { ...base, a: est('a', xa * s, Ka([[0, gua(aspA)], [h - 9, gua(aspA)], [h - 4, kk ? 'tajo_carga' : 'puno_carga'], [h, kk ? 'tajo' : 'puno', 'snap'], [h + 14, kk ? 'tajo' : 'puno'], [h + 22, gua(aspA)]]), { expr: EXPR.grito, viento: [-0.25 * s, 0.03, 0], brillo: kk ? 0.6 : 0, ...(kk ? {} : { alcanza: hacia((o) => mix3(o.pos[Bn.handL]!, o.pos[Bn.handR]!, 0.5), smooth((tg + 3) / 3) * (1 - smooth((tg - 10) / 5))) }) }), d: est('d', xd * s, Kd([[0, gua(aspD)], [h - 4, gua(aspD)], [h - 1, arm(aspD) ? 'bloqueo_arma' : 'bloqueo', 'snap'], [h + 18, arm(aspD) ? 'bloqueo_arma' : 'bloqueo'], [h + 26, gua(aspD)]]), { expr: EXPR.esfuerzo, viento: [0.2 * s, 0.02, 0] }), foco: [((xa + xd) / 2) * s, 1.18, 0], antes: [(k) => E.onda(k.T, k.V, pt(k), 2.4, tg / 13, '#ffffff', true)], luego: [golpazo(pt, 0.26, 0, 'd'), polvareda([(xd - 0.2) * s, 0, 0.3], 1.0, tg - 2, 20, idn, 8, -0.6 * s), polvareda([(xd + 0.3) * s, 0, 0.1], 0.8, tg - 5, 20, idn + 4, 7, -0.4 * s)] };
      }
      case 'esquiva': {
        const xa = lerp(-1.9, -0.2, ease.io(clamp((u - (h - 9)) / 12))), kk = arm(aspA), xd = 0.62 + 0.3 * ease.out3(clamp((tg + 3) / 8));
        return { ...base, a: est('a', xa * s, Ka([[0, gua(aspA)], [h - 9, gua(aspA)], [h - 4, kk ? 'tajo_carga' : 'puno_carga'], [h, kk ? 'tajo' : 'puno', 'snap'], [h + 14, kk ? 'tajo' : 'puno'], [h + 22, gua(aspA)]]), { expr: tg < 2 ? EXPR.grito : EXPR.sorpresa, viento: [-0.3 * s, 0.03, 0], brillo: kk ? 0.5 : 0 }), d: est('d', xd * s, Kd([[0, gua(aspD)], [h - 5, gua(aspD)], [h - 1, 'esquiva', 'snap'], [h + 14, 'esquiva'], [h + 24, 'gancho_carga']]), { p: [xd * s, 0, 0.42 * smooth((tg + 4) / 5)], expr: tg < 6 ? EXPR.calma : EXPR.burla, viento: [0.34 * s, 0.04, 0], estela: tg > -4 && tg < 7 ? [[-0.26 * s, 0, -0.3], [-0.12 * s, 0, -0.16]] : [] }), foco: [((xa + xd) / 2) * s, 1.15, 0], luego: [(k) => { if (tg > -4 && tg < 8) E.lineasVelocidad(k.T, k.W, k.H, 0, Math.floor(f / 2), k.col, false, 0.35); }, ...(kk ? [((k) => { const P = (x: number, y: number): P2 => k.en([k.a.p[0] + x * s, y, 0.3]); E.tajo(k.T, P(-0.35, 2.3), P(1.9, 2.3), P(1.1, 0.25), k.V.p(k.a.p).s * 0.18, (tg + 3) / 13, k.col); }) as Pinta] : [])] };
      }
      case 'vuelo': {
        const q = clamp(u / Math.max(1, h)), x = lerp(-3.4, 3.2, q), y = tg < 0 ? 0.35 + Math.sin(q * Math.PI) * 0.55 : 0, cae = tg >= 0;
        return { ...base, a: est('a', -7 * s, Ka([[0, 'guardia']]), { ver: false }), d: est('d', x * s, Kd([[0, 'volando'], [h, 'volando'], [h + 7, 'tumbado']]), { p: [x * s, y, 0], suelta: true, expr: cae ? EXPR.fuera : EXPR.dolor, herido: 0.8, viento: [-0.6 * s, 0.05, 0], estela: tg < 0 ? [[-0.6 * s, -0.03, 0], [-1.2 * s, -0.06, 0]] : [] }), foco: [(x + (cae ? 0 : 0.2)) * s, cae ? 0.75 : 1.05 + y * 0.5, 0], solo: ata === 'A' ? 'B' : 'A', az: 12 * s, dist: cae ? 1.25 : 1.1, antes: [(k) => { if (tg < 0) E.lineasVelocidad(k.T, k.W, k.H, 0, Math.floor(f / 2), k.cold, false, 1); }, (k) => { if (cae) crater(k, [3.4 * s, 0, 0], 1.5, tg); }], luego: [polvareda([3.3 * s, 0, 0.3], 2.4, tg, 34, idn, 14), piedras([3.3 * s, 0, 0], tg, 20, 1.1, 0.25 * s), (k) => E.onda(k.T, k.V, [3.3 * s, 0.03, 0], 4, tg / 16, '#ffffff')] };
      }
      case 'energia': {
        const sale = tg >= 0, xd = 3.6 + (tg > 5 ? 1.4 * ((tg - 5) / 24) : 0), c = clamp(u / Math.max(1, h)), gr = sale ? lerp(0.1, 0.36, ease.out5(clamp(tg / 6))) * (1 - 0.8 * smooth((tg - (dur - h) * 0.72) / 9)) : 0;
        const ma = (k: Kit) => add(mano(k.sa, mia), [0.17 * s * ka.b.scale, 0.03, 0]);
        return { ...base, a: est('a', -3.1 * s, Ka([[0, 'lanza_carga'], [h - 3, 'lanza_carga'], [h, 'lanza', 'snap'], [dur, 'lanza']]), { expr: sale ? EXPR.grito : EXPR.esfuerzo, aura: 0.5 + 0.6 * c, viento: [sale ? -0.55 * s : -0.12 * s, sale ? 0.06 : 0.2, 0] }), d: est('d', xd * s, Kd([[0, gua(aspD)], [h, gua(aspD)], [h + 4, 'bloqueo', 'snap'], [dur, 'bloqueo']]), { expr: EXPR.esfuerzo, herido: sale ? 0.6 : 0.2, viento: [sale ? 0.5 * s : 0.05 * s, 0.05, 0] }), foco: [(sale ? lerp(-1.4, 0.3, ease.out3(clamp(tg / 10))) : -2.7) * s, 1.25, 0], solo: sale ? null : ata, dist: sale ? 1.18 : 1, az: sale ? 16 * s : undefined, antes: [flotan(7, roc, idn, -3.1 * s)], luego: [(k) => { const m = ma(k), q = k.V.p(m); if (!sale) { const pu = mano(k.sa, mia), o = k.V.p(pu); E.esfera(k.T, o.x, o.y, o.s * lerp(0.05, 0.2, c), f, k.col); return; } if (gr < 0.02) return; const b0 = lerp(0, 1, clamp((tg + 1) / 5)), de = add(k.sd.pos[Bn.chest]!, [-0.35 * s, 0, 0]), b = mix3(m, de, b0), z = k.V.p(b); E.rayoEnergia(k.T, [q.x, q.y], [z.x, z.y], q.s * gr * 0.6, z.s * gr, f, k.col); E.esfera(k.T, q.x, q.y, q.s * gr * 0.75, f, k.col); if (b0 >= 1) { E.impacto(k.T, z.x, z.y, z.s * gr * 2, (f % 5) / 9, f, k.col); E.chispas(k.T, z.x, z.y, z.s * 1.2, (f % 9) / 9, f, k.col, 18, s > 0 ? Math.PI : 0); } }, polvareda([-3.4 * s, 0, 0.2], 1.5, tg, 26, idn, 9, -0.7 * s), piedras([xd * s, 0, 0], tg - 6, 14, 0.9, 0.4 * s)] };
      }
      case 'explosion': {
        const e = tg / Math.max(16, (dur - h) * 0.92), em = 3 * ease.out3(clamp(tg / 16));
        return { ...base, a: est('a', (-1.7 - em) * s, Ka([[0, gua(aspA)], [h, 'bloqueo', 'snap'], [h + 14, 'aterriza']]), { viento: [-0.6 * s, 0.1, 0], expr: EXPR.esfuerzo }), d: est('d', (1.7 + em) * s, Kd([[0, gua(aspD)], [h, 'bloqueo', 'snap'], [h + 14, 'aterriza']]), { viento: [0.6 * s, 0.1, 0], expr: EXPR.esfuerzo }), foco: [0, 1.9, 0], dist: 1.25, luego: [(k) => { const q = k.V.p([0, conSuelo(k.lugar.tipo) ? 0 : 1.2, 0]); E.explosion(k.T, q.x, q.y, q.s * 2.7, e, f, k.col, conSuelo(k.lugar.tipo)); }, piedras([0, 0.2, 0], tg, 30, 1.7), polvareda([-2.2, 0, 0.6], 2, tg - 3, 34, idn, 10, -0.8), polvareda([2.2, 0, 0.6], 2, tg - 3, 34, idn + 7, 10, 0.8)] };
      }
      case 'aire': {
        const y0 = 5.2, q = clamp(u / Math.max(1, h)), xa = lerp(-2.6, -0.52, ease.in(q)), ya = y0 + lerp(1.5, 0.12, ease.in(q)), k0 = Math.max(0, tg - 3) / 24, xd = 0.5 + 2.6 * k0, yd = y0 - 5.2 * k0 - 3 * k0 * k0, pie = idn % 2 === 0;
        const pt = (k: Kit): V3 => (pie ? k.sd.pos[Bn.chest]! : cara(k.sd));
        return { ...base, a: est('a', xa * s, Ka([[0, 'salto'], [h - 5, 'salto'], [h, pie ? 'patada_aerea' : 'puno', 'snap'], [h + 9, pie ? 'patada_aerea' : 'puno'], [h + 18, 'flota']]), { p: [xa * s, ya, 0], suelta: true, expr: EXPR.grito, viento: [-0.4 * s, 0.25, 0], aura: 0.45, estela: tg < 0 ? [[-0.5 * s, 0.32, 0]] : [], ...(pie ? {} : { alcanza: hacia(cara, smooth((tg + 3) / 3) * (1 - smooth((tg - 5) / 4))) }) }), d: est('d', xd * s, Kd([[0, 'flota'], [h - 2, 'bloqueo', 'io'], [h + 1.5, pie ? 'golpe_vientre' : 'golpe_cara', 'snap'], [h + 5, pie ? 'golpe_vientre' : 'golpe_cara'], [h + 11, 'volando']]), { p: [xd * s, yd, 0], suelta: true, expr: tg < 0 ? EXPR.furia : EXPR.dolor, herido: tg < 0 ? 0.3 : 0.7, viento: [0.1 * s, 0.3, 0] }), foco: [((xa + xd) / 2) * s, lerp(ya, yd, 0.5) + 1.15, 0], el: -9, antes: [(k) => E.lineasVelocidad(k.T, k.W, k.H, tg < 0 ? 0.62 * s : 1.1 * s, Math.floor(f / 2), k.col, false, 0.6), focoLineas(pt, 0, 7)], luego: [golpazo(pt, 0.36, s > 0 ? 0.6 : Math.PI - 0.6)] };
      }
      case 'caida': {
        const q = clamp(u / Math.max(1, h)), y = tg < 0 ? lerp(6.5, 0, ease.in(q)) : 0, x = lerp(-0.9, 0, q) * s;
        return { ...base, a: est('a', -6 * s, Ka([[0, 'flota']]), { ver: false }), d: est('d', x, Kd([[0, 'caida'], [h, 'caida'], [h + 1, 'tumbado', 'snap']]), { p: [x, y, 0], suelta: true, expr: tg < 0 ? EXPR.dolor : EXPR.fuera, herido: 0.9, viento: [0, tg < 0 ? 0.7 : 0.05, 0], estela: tg < 0 ? [[0, 0.7, 0], [0, 1.4, 0]] : [] }), foco: [x, tg < 0 ? Math.max(1.2, y * 0.72 + 1.05) : 0.85, 0], solo: ata === 'A' ? 'B' : 'A', az: 8 * s, dist: tg < 0 ? 1.35 : lerp(1.35, 1.12, smooth(tg / 20)), antes: [(k) => { if (tg < 0) E.lineasVelocidad(k.T, k.W, k.H, Math.PI / 2, Math.floor(f / 2), k.cold, false, 0.9); else crater(k, [0, 0, 0], 2, tg); }], luego: [(k) => E.onda(k.T, k.V, [0, 0.03, 0], 5.2, tg / 18, '#ffffff'), polvareda([0, 0, 0.35], 3, tg, 38, idn, 16), piedras([0, 0, 0], tg, 26, 1.35)] };
      }
      case 'tecnica': {
        const alto = idn % 2 === 0, p0: PoseId = arm(aspA) ? 'tajo_carga' : alto ? 'al_cielo' : 'carga', p1: PoseId = arm(aspA) ? 'tajo' : 'dos_palmas', c = clamp(u / Math.max(1, h));
        return { ...base, a: est('a', -1.6 * s, Ka([[0, 'carga'], [Math.min(8, h * 0.3), p0], [h - 3, p0], [h, p1, 'snap'], [dur, p1]]), { expr: tg < 0 ? EXPR.esfuerzo : EXPR.grito, aura: 0.6 + 0.7 * c, viento: [tg < 0 ? 0 : -0.5 * s, 0.3, 0], brillo: arm(aspA) ? 0.5 + 0.5 * c : 0 }), d: est('d', 4.8 * s, Kd([[0, 'guardia'], [h, 'bloqueo', 'io']]), { ver: tg >= 0, expr: EXPR.sorpresa }), foco: [(tg < 0 ? -1.4 : lerp(-1.2, 0.9, ease.out3(clamp(tg / 12)))) * s, tg < 0 ? 1.5 : 1.35, 0], solo: tg < 0 ? ata : null, dist: tg < 0 ? 1.18 : 1.32, az: tg < 0 ? undefined : 12 * s, fondo: tg > 0 && tg < 6 ? 'velocidad' : 'lugar', antes: [flotan(10, roc, idn, -1.6 * s), (k) => fenomeno(k, aspA.elemento, 'atras', c, tg, s, idn, alto), (k) => { for (let i = 0; i < 2; i++) E.onda(k.T, k.V, [-1.6 * s, 0.03, 0], 3, ((f + i * 8) % 16) / 16, k.col[1]); }], luego: [(k) => fenomeno(k, aspA.elemento, 'frente', c, tg, s, idn, alto), descargas('a', 0.8), polvareda([-1.8 * s, 0, 0.3], 2, tg, 28, idn, 10, -0.6 * s), piedras([1.6 * s, 0, 0], tg - 2, 18, 1.2, 0.5 * s)] };
      }
      case 'dialogo': {
        const quien = plano.dialogo?.quien === 'narrador' ? ata : plano.dialogo?.quien ?? ata, esA = quien === ata, ha = plano.dialogo ? [0.1, 0.8, 0.45, 1, 0.25, 0.7][Math.floor(f / 3) % 6]! * (u < dur - 6 ? 1 : 0) : 0;
        const ex = (a: Aspecto): Expr => ({ ...(a.mirada === 'vivo' ? EXPR.burla : a.mirada === 'feroz' ? EXPR.furia : EXPR.calma), boca: ha > 0.15 ? 'habla' : 'cerrada', habla: ha }), p: PoseId = idn % 4 === 0 ? 'senala' : idn % 4 === 1 ? 'firme_viento' : idn % 4 === 2 ? 'cruzados' : 'guardia', y = Math.sin(f * 0.16) * 0.006;
        return { ...base, a: est('a', esA ? 0 : -2.6 * s, Ka([[0, p]]), { ver: esA || plano.encuadre === 'hombro', p: [(esA ? 0 : -2.6) * s, y, 0], expr: ex(aspA) }), d: est('d', esA ? 2.6 * s : 0, Kd([[0, p]]), { ver: !esA || plano.encuadre === 'hombro', p: [(esA ? 2.6 : 0) * s, y, 0], expr: ex(aspD) }), foco: [0, 1.3, 0], solo: quien, fuerza: ['entero', 'general'].includes(plano.encuadre) ? 'medio' : plano.encuadre };
      }
      case 'final': return { ...base, a: est('a', -0.9 * s, Ka([[0, 'firme_viento']]), { expr: EXPR.cansado, herido: 0.7, viento: [0.24 * s + Math.sin(f * 0.09) * 0.05, 0.02, 0.03] }), d: est('d', 1.5 * s, Kd([[0, idn % 3 === 0 ? 'rodilla' : 'tumbado']]), { expr: EXPR.fuera, herido: 1, suelta: true, p: [1.5 * s, 0, -0.4] }), foco: [0.1 * s, 1, 0], antes: [(k) => crater(k, [1.5 * s, 0, -0.4], 1.3, 99)] };
    }
  })();

  if (op.quienes) { toma.d.ver = false; if (op.quienes === 'nadie') toma.a.ver = false; else if (plano.accion === 'paisaje') toma.a.p = [-0.9 * s, 0, 0]; }

  // ---------- cuerpos ----------
  const raiz = (e: Est) => ({ p: e.p, q: e.gira ? qmul(qeuler(e.yaw, 0, 0), e.gira) : qeuler(e.yaw, 0, 0) });
  let sd = solve(kd.ctx, toma.d.pose, raiz(toma.d), undefined, !toma.d.suelta); const sa = solve(ka.ctx, toma.a.pose, raiz(toma.a), toma.a.alcanza?.(sd), !toma.a.suelta);
  if (toma.d.alcanza) sd = solve(kd.ctx, toma.d.pose, raiz(toma.d), toma.d.alcanza(sa), !toma.d.suelta);

  // ---------- cámara ----------
  const kEsc = (toma.solo ? (toma.solo === ata ? ka : kd).b.scale : (ka.b.scale + kd.b.scale) / 2), suyo = toma.solo ? (toma.solo === ata ? sa : sd) : null, cab: V3 | null = !suyo ? null : toma.parte === undefined ? suyo.pos[Bn.head]! : add(suyo.pos[toma.parte]!, [0, -0.1 * kEsc, 0]);
  const V = camara(W, H, plano, toma, kEsc, t, f, tg, s, idn, cab);
  g.save();
  if (V.cam.giro) { g.translate(W / 2, H / 2); g.rotate(V.cam.giro); const c = Math.abs(Math.cos(V.cam.giro)) + Math.abs(Math.sin(V.cam.giro)) * Math.max(W / H, H / W); g.scale(c, c); g.translate(-W / 2, -H / 2); }
  const T = new Trazo(g, op.modo, esc, L.dir, '#14121c', Math.floor(f / 3)), en = (v: V3): P2 => { const q = V.p(v); return [q.x, q.y]; };
  const K: Kit = { T, V, W, H, f, a: toma.a, d: toma.d, sa, sd, col, cold, L, lugar, en, esc };

  const imp = op.impacto ?? (plano.accion === 'impacto' ? (Math.floor(f / 3) % 2 ? 'oscuro' : 'claro') : null);
  if (imp) { cuadroImpacto(K, imp, aspA, aspD, sem, toma); g.restore(); return; }

  if (toma.fondo === 'velocidad') E.lineasVelocidad(T, W, H, plano.accion === 'gancho' ? -Math.PI / 2 : 0, Math.floor(f / 2), mirarFondo(col, L), true, 1.2);
  else dibujarFondo(T, V, lugar, f);
  for (const p of toma.antes) p(K);
  const fig: { z: number; e: Est; q: Solved; a: Aspecto; sm: number; c: Col; dex: boolean }[] = [];
  if (toma.d.ver) fig.push({ z: V.p(sd.pos[Bn.chest]!).z, e: toma.d, q: sd, a: aspD, sm: sem[1]!, c: cold, dex: ata !== 'A' });
  if (toma.a.ver) fig.push({ z: V.p(sa.pos[Bn.chest]!).z, e: toma.a, q: sa, a: aspA, sm: sem[0]!, c: col, dex: ata === 'A' });
  fig.sort((x, y) => y.z - x.z);
  if (toma.fondo === 'lugar' && conSuelo(lugar.tipo)) for (const x of fig) sombraSuelo(K, x.q);
  for (const x of fig) {
    if (x.z < 0.35) continue;
    if (x.e.aura > 0) { if (x.z < 2.2 * kEsc) E.ascenso(T, W, H, Math.floor(f / 2), x.c, x.e.aura * 0.8); else E.aura(T, caja(V, x.q), Math.floor(f / 2), x.c, x.e.aura); }
    const datos = (S: Solved) => ({ asp: x.a, semilla: x.sm, s: S, sL: x.e.pose.sL, sR: x.e.pose.sR, expr: x.e.expr, viento: x.e.viento, fase: f, herido: x.e.herido, zurdo: !x.dex });
    for (const o of [...(x.e.estela ?? [])].reverse()) { T.silueta = mezcla(x.c[1], op.modo === 'lapiz' ? '#ffffff' : L.cielo[1], 0.42); dibujarFigura(T, V, datos({ pos: x.q.pos.map((v) => add(v, o)), rot: x.q.rot })); T.silueta = null; }
    dibujarFigura(T, V, { ...datos(x.q), halo: x.e.aura > 0.2 ? x.c[1] : undefined, fantasmas: x.e.fantasmas, brilloArma: x.e.brillo });
  }
  for (const p of toma.luego) p(K);
  const ef = plano.efectos;
  if (ef.includes('lluvia')) E.ambiente(T, W, H, 'lluvia', f, '#dfeaf2');
  if (ef.includes('brasas')) E.ambiente(T, W, H, 'brasas', f, '#ff9a3c');
  if (lugar.tipo === 'nieve') E.ambiente(T, W, H, 'nieve', f, '#ffffff');
  if (lugar.tipo === 'pradera' && !ef.includes('lluvia')) E.ambiente(T, W, H, 'hojas', f, tinte('#f3c4cf', L));
  if (ef.includes('foco') && toma.solo && h < 0) E.lineasFoco(T, W, H, W / 2, H * 0.46, Math.min(W, H) * 0.52, Math.floor(f / 2), L.noche ? '#dfe7ff' : '#1a1724', 0.8);
  if (ef.includes('destello') && h >= 0 && f - h >= 0 && f - h < 5) { g.globalAlpha = 0.85 * (1 - (f - h) / 5); g.fillStyle = '#ffffff'; g.fillRect(-W, -H, W * 3, H * 3); g.globalAlpha = 1; }
  g.restore();
}

const numero = (id: string): number => { let n = 7; for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0; return n % 9973; };
const banos = new WeakMap<Aspecto, Map<Luz, Aspecto>>();
/** Los colores del luchador bañados por la luz de la escena. */
function bano(a: Aspecto, L: Luz): Aspecto {
  let m = banos.get(a); if (!m) banos.set(a, (m = new Map())); let r = m.get(L);
  if (!r) { r = { ...a, piel: tinte(a.piel, L), pelo: tinte(a.pelo, L), c1: tinte(a.c1, L), c2: tinte(a.c2, L), c3: tinte(a.c3, L) }; m.set(L, r); } return r;
}
const mirarFondo = (c: Col, L: Luz): Col => [mezcla(c[1], '#ffffff', 0.6), mezcla(c[1], L.cielo[1], 0.35), mezcla(c[2], L.cielo[0], 0.45)];

/** Acciones en las que se tocan: giradas del todo, el golpe quedaría tapado. */
const CONTACTO = new Set<string>(['punetazo', 'patada', 'gancho', 'rafaga', 'tajo', 'bloqueo', 'esquiva', 'aire']), LARGO = new Set<string>(['paisaje', 'energia', 'tecnica', 'explosion']);
function camara(W: number, H: number, plano: PlanoDibujo, t0: Toma, k: number, t: number, f: number, tg: number, s: number, idn: number, cabeza: V3 | null): Vista {
  const enc = t0.fuerza ?? plano.encuadre, solo = t0.solo, frente = solo ? (solo === 'A' ? 1 : -1) : s; // el luchador A siempre mira a la derecha
  const c: V3 = [...t0.foco]; let d: number, el: number, fov: number, az: number, giro = 0;
  az = t0.az ?? (solo ? (90 - 52) * frente : ((idn % 5) - 2) * 7);
  switch (enc) {
    case 'general': d = solo ? 6.6 : 8.6; el = 5; fov = 36; break;
    case 'entero': d = solo ? 4.5 : 5.9; el = 2; fov = 35; break;
    case 'medio': d = solo ? 2.7 : 4; el = 0; fov = 32; if (cabeza) { c[0] = lerp(c[0], cabeza[0], 0.6); c[1] = cabeza[1] - 0.24 * k; } break;
    case 'primer': d = solo ? 1.75 : 2.9; el = -1; fov = 27; if (cabeza) { c[0] = cabeza[0]; c[1] = cabeza[1] + 0.04 * k; c[2] = cabeza[2]; } break;
    case 'detalle': d = solo ? 1.05 : 2.3; el = 0; fov = 21; if (cabeza) { c[0] = cabeza[0]; c[1] = cabeza[1] + 0.1 * k; c[2] = cabeza[2]; } break;
    case 'picado': d = solo ? 4.7 : 6.8; el = 46; fov = 34; break;
    case 'contrapicado': d = solo ? 3.1 : 4.7; el = -15; fov = 42; if (solo) c[1] += 0.25 * k; break;
    case 'holandes': d = solo ? 3.1 : 4.6; el = -5; fov = 36; giro = (idn % 2 ? 1 : -1) * 0.22; break;
    case 'hombro': d = 4.2; el = 5; fov = 34; az = (90 + 58) * -frente; break;
  }
  if (t0.el !== undefined) el += t0.el;
  d *= (t0.dist ?? 1) * k; const lejos = enc === 'general' && plano.accion === 'paisaje', vert = H > W; if (lejos) d = t0.dist!;
  if (vert) {
    // En vertical los dos se colocan en profundidad, uno cerca y otro al fondo, y la cámara busca la distancia a la que caben justos.
    if (solo) d *= enc === 'general' ? 0.64 : enc === 'entero' ? 0.82 : 0.94;
    else if (enc !== 'hombro') {
      const junto = CONTACTO.has(plano.accion); az = (idn % 2 ? 1 : -1) * s * (junto ? 34 : LARGO.has(plano.accion) ? 64 : 56); d *= enc === 'general' ? 0.66 : 0.8; if (lejos) { el = 4; c[1] = 1.7; } const cae = plano.accion === 'final'; if (cae) { az *= 0.75; c[0] = 0.42 * s; }
      const a = (az * Math.PI) / 180, th = Math.tan((fov * Math.PI) / 360) / 0.8; let cabe = 0;
      for (const q of [t0.a, t0.d]) if (q.ver) { const x = q.p[0] - c[0], z = q.p[2] - c[2], ancho = cae && q === t0.d ? 1.02 : giro ? 0.72 : 0.46; cabe = Math.max(cabe, (Math.abs(x * Math.cos(a) - z * Math.sin(a)) + ancho * k) / th + x * Math.sin(a) + z * Math.cos(a)); }
      d = lerp(d, clamp(cabe, d * 0.62, d * 1.6), 0.75);
    }
    if (!cabeza || !solo || enc === 'general' || enc === 'entero') c[1] += d * 0.07;
  }
  const e = smooth(t), cm: Camara = plano.camara;
  if (cm === 'empuje') d *= lerp(1.08, 0.84, e); else if (cm === 'alejar') d *= lerp(0.8, 1.12, ease.out(t)); else if (cm === 'orbita') az += lerp(-17, 17, e) * s;
  let dx = 0, dy = 0; const pa = vert ? 0.045 : 0.16; if (cm === 'paneo_izq') dx = lerp(pa, -pa, e) * d; if (cm === 'paneo_der') dx = lerp(-pa, pa, e) * d; if (cm === 'subir') { dy = lerp(-0.13, 0.1, e) * d; el += lerp(-5, 6, e); }
  let am = cm === 'temblor' || plano.efectos.includes('temblor') ? 0.006 : 0.0016; if (tg >= 0 && tg < 16) am += 0.03 * Math.exp(-tg / 4.5);
  const tx = noise1(f * 0.9, 3) * am * d * 2, ty = noise1(f * 0.9, 9) * am * d * 2;
  const A = (az * Math.PI) / 180, B = (el * Math.PI) / 180, o: V3 = [c[0] + dx + tx + Math.sin(A) * Math.cos(B) * d, c[1] + dy + ty + Math.sin(B) * d, c[2] + Math.cos(A) * Math.cos(B) * d];
  if (o[1] < 0.16 && c[1] < 4) o[1] = 0.16; // nunca bajo el suelo
  return new Vista(W, H, { ojo: o, mira: [c[0] + dx + tx, c[1] + dy + ty, c[2]], fov, giro });
}

function caja(V: Vista, q: Solved): [number, number, number, number] {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const v of q.pos) { const p = V.p(v); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const c = V.p(q.pos[Bn.chest]!), r = c.s * 0.2; x0 = Math.max(x0, c.x - c.s * 0.62); x1 = Math.min(x1, c.x + c.s * 0.62); return [x0 - r * 0.4, y0 - r, x1 + r * 0.4, y1 + r * 0.4];
}
function sombraSuelo(k: Kit, q: Solved): void {
  const y = Math.min(q.pos[Bn.footL]![1], q.pos[Bn.footR]![1], q.pos[Bn.hips]![1]), c: V3 = [q.pos[Bn.hips]![0], 0, q.pos[Bn.hips]![2]], p = k.V.p(c); if (p.z < 0.5 || y > 4) return;
  const inc = clamp(k.V.cam.ojo[1] / Math.max(0.6, Math.hypot(c[0] - k.V.cam.ojo[0], k.V.cam.ojo[1], c[2] - k.V.cam.ojo[2])), 0.05, 1), an = Math.max(0.42, Math.abs(q.pos[Bn.footL]![0] - q.pos[Bn.footR]![0]) * 0.62 + 0.24, Math.abs(q.pos[Bn.head]![0] - q.pos[Bn.hips]![0])), r = p.s * an * (1 - clamp(y / 5) * 0.5);
  if (salpica(k.lugar.tipo) && y < 0.4) for (let i = 0; i < 3; i++) { const t = ((k.f + i * 11) % 33) / 33; k.T.g.globalAlpha = (1 - t) * 0.8; k.T.g.strokeStyle = k.T.modo === 'lapiz' ? '#8f9ac2' : k.L.nube; k.T.g.lineWidth = Math.max(1, p.s * 0.014); k.T.g.stroke(elipse(p.x, p.y, r * (0.8 + t * 1.3), r * (0.8 + t * 1.3) * inc)); k.T.g.globalAlpha = 1; }
  k.T.mancha(elipse(p.x, p.y, r, Math.max(2 * k.esc, r * inc)), k.T.modo === 'lapiz' ? '#8f9ac2' : '#17142a', 0.36 * (1 - clamp(y / 4) * 0.7));
}
/** Piedras que levitan alrededor de quien reúne energía. */
const flotan = (n: number, color: string, sm: number, x0 = 0): Pinta => (k) => { if (!conSuelo(k.lugar.tipo)) return; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + sm, y = ((rnd(i, sm, 1) * 60 + k.f * (0.5 + rnd(i, sm, 2) * 0.8)) % 60) / 60, q = k.V.p([x0 + Math.cos(a) * (0.7 + rnd(i, sm, 3) * 1.1), y * 2.1, Math.sin(a) * 0.9]); if (q.z < 0.5) continue; const r = q.s * (0.03 + rnd(i, sm, 4) * 0.08) * Math.min(1, y * 6, (1 - y) * 5), ps: P2[] = []; if (r < 0.8) continue; for (let j = 0; j < 6; j++) { const b = (j / 6) * TAU + k.f * 0.06 * rnds(i, 5); ps.push([q.x + Math.cos(b) * r * (0.7 + rnd(i, j) * 0.5), q.y + Math.sin(b) * r * (0.6 + rnd(i, j, 2) * 0.4)]); } k.T.pieza([poli(casco(ps))], color, clamp(r * 0.1, 0.8 * k.esc, 2.6 * k.esc), r * 0.5); } };
const descargas = (q: 'a' | 'd', fu: number): Pinta => (k) => { const S = q === 'a' ? k.sa : k.sd, c = q === 'a' ? k.col : k.cold; if (k.f % 5 > 2) return; for (let i = 0; i < 3; i++) { const b = [Bn.head, Bn.handL, Bn.handR, Bn.footL, Bn.footR, Bn.hips][Math.floor(rnd(i, k.f, 1) * 6)]!, v = S.pos[b]!, p = k.V.p(v), a = rnd(i, k.f, 2) * TAU, r = p.s * (0.3 + rnd(i, k.f, 3) * 0.55) * fu; E.relampago(k.T, [p.x, p.y], [p.x + Math.cos(a) * r, p.y + Math.sin(a) * r], p.s * 0.014, k.f * 3 + i, c, 1, 0.3); } };
function crater(k: Kit, p: V3, r: number, tg: number): void {
  if (!conSuelo(k.lugar.tipo) || tg < 0) return; const q = k.V.p(p), T = k.T; if (q.z < 1) return; const inc = clamp(k.V.cam.ojo[1] / Math.max(0.6, q.z), 0.08, 1), R = q.s * r * ease.out5(clamp(tg / 5));
  const b = tinte(colorRoca[k.lugar.tipo], k.L); T.mancha(elipse(q.x, q.y, R * 1.12, R * 1.12 * inc), mezcla(b, '#ffffff', 0.12)); T.mancha(elipse(q.x, q.y + R * 0.05 * inc, R * 0.92, R * 0.86 * inc), mezcla(b, '#1b1628', 0.5));
  for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + rnds(i, 7) * 0.2, l = R * (1.25 + rnd(i, 8) * 0.8), m = a + rnds(i, 9) * 0.14; T.raya(poli([[q.x + Math.cos(a) * R, q.y + Math.sin(a) * R * inc], [q.x + Math.cos(m) * l * 0.8, q.y + Math.sin(m) * l * 0.8 * inc], [q.x + Math.cos(a) * l, q.y + Math.sin(a) * l * inc]], false), clamp(q.s * 0.02, 1.2 * k.esc, 5 * k.esc), mezcla(b, '#1b1628', 0.6)); }
}
/** Técnica especial según el elemento del luchador. */
function fenomeno(k: Kit, el: Elemento, capa: 'atras' | 'frente', c: number, tg: number, s: number, sm: number, alto: boolean): void {
  const { T, V, f, col, esc } = k, g = T.g, P = (x: number, y: number, z = 0) => V.p([x, y, z]), x0 = k.a.p[0], fue = tg >= 0, e = ease.out3(clamp(tg / 14));
  const pua = (x: number, z: number, h: number, inc: number, color: string, w = 0.2) => { const a = P(x - w, 0, z), b = P(x + w, 0, z), t = P(x + inc, h, z); if (a.z < 0.6) return; const m = P(x + inc * 0.4 + w * 0.25, h * 0.45, z); T.pieza([poli([[a.x, a.y], [t.x, t.y], [b.x, b.y]])], color, clamp(a.s * 0.012, esc, 4 * esc), 0); T.mancha(poli([[b.x, b.y], [t.x, t.y], [m.x, m.y], [lerp(a.x, b.x, 0.55), a.y]]), mezcla(color, '#1c2140', 0.32)); };
  const orbe = (r: number) => { if (fue || capa === 'atras') return; const p = alto ? P(x0, 2.95 + r * 0.6) : P(x0 + 0.1 * s, 1.15, 0.35); E.esfera(T, p.x, p.y, p.s * r, f, col); };
  switch (el) {
    case 'fuego': if (capa === 'atras') { const n = fue ? 9 : 5; for (let i = 0; i < n; i++) { const x = fue ? x0 + s * (0.9 + i * 0.85) : x0 + rnds(i, sm) * 1.6, vive = fue ? clamp(tg / 3 - i * 0.6) : c, q = P(x, 0, -0.5 + rnd(i, 3)), h = q.s * (1.2 + rnd(i, Math.floor(f / 2)) * 1.4) * vive * (fue ? 1.5 : 0.8), w = q.s * 0.42; if (h < 3) continue; for (const [z, cc] of [[1, col[2]], [0.72, col[1]], [0.42, col[0]]] as const) { g.globalAlpha = 0.94; g.fillStyle = cc; const ps: P2[] = [[q.x - w * z, q.y]]; for (let j = 0; j < 5; j++) ps.push([q.x + (j / 4 - 0.5) * 2 * w * z * 0.8 + rnds(i, j, Math.floor(f / 2)) * w * 0.2, q.y - h * z * (j % 2 ? 1 : 0.62) * (1 - Math.abs(j / 4 - 0.5) * 0.7)]); ps.push([q.x + w * z, q.y]); g.fill(poli(ps)); g.globalAlpha = 1; } } } else { orbe(0.12 + 0.5 * c); E.ambiente(T, k.W, k.H, 'brasas', f, col[1]); } break;
    case 'rayo': if (capa === 'atras') { for (let i = 0; i < (fue ? 5 : 2); i++) { if ((f + i * 3) % 7 > 3) continue; const x = fue ? x0 + s * (1 + rnd(i, Math.floor(f / 3)) * 5) : x0 + rnds(i, Math.floor(f / 3)) * 1.7, a = P(x + rnds(i, f) * 0.8, 6.5, -1), b = P(x, 0, -0.4); E.relampago(T, [a.x, a.y], [b.x, b.y], b.s * 0.07, Math.floor(f / 2) * 5 + i, col, 3, 0.16); } } else { orbe(0.1 + 0.36 * c); if (fue) { const m = k.V.p(k.sa.pos[Bn.handR]!), b = P(x0 + s * (0.6 + 5.6 * e), 1.25); for (let i = 0; i < 3; i++) E.relampago(T, [m.x, m.y], [b.x, b.y + rnds(i, f) * 40 * esc], b.s * 0.08, f * 3 + i, col, 3, 0.14); } } break;
    case 'hielo': if (capa === 'atras' || fue) for (let i = 0; i < (fue ? 11 : 5); i++) { if ((i % 2 === 0) === (capa === 'frente') && fue) continue; const v = fue ? clamp((tg - i * 0.8) / 4) : c * 0.6; if (v > 0) pua(fue ? x0 + s * (0.9 + i * 0.5) : x0 + rnds(i, sm) * 1.3, i % 2 ? 0.5 : -0.6, (0.7 + rnd(i, sm, 2) * 1.7) * ease.back(v), 0.45 * s, col[1], 0.16 + rnd(i, 4) * 0.12); } if (capa === 'frente') orbe(0.1 + 0.3 * c); break;
    case 'tierra': for (let i = 0; i < (fue ? 10 : 4); i++) { if ((i % 2 === 0) === (capa === 'frente') && fue) continue; const v = fue ? clamp((tg - i * 0.9) / 4) : c * 0.45; if (v > 0) pua(fue ? x0 + s * (0.9 + i * 0.56) : x0 + rnds(i, sm) * 1.4, i % 2 ? 0.45 : -0.6, (0.8 + rnd(i, sm, 2) * 1.5) * ease.back(v), 0.3 * s, tinte(colorRoca[k.lugar.tipo], k.L), 0.3); } break;
    case 'viento': if (capa === 'frente') for (let i = 0; i < 6; i++) { const t = ((f * 0.06 + i / 6) % 1), q = fue ? P(x0 + s * (0.8 + e * 5 * (0.5 + i * 0.12)), 1.2) : P(x0, 0.4 + i * 0.36), r = q.s * (fue ? 0.9 : 0.55 + 0.4 * Math.sin(i)); const a = t * TAU; E.tajo(T, [q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * 0.5], [q.x + Math.cos(a + 1.1) * r * 1.9, q.y + Math.sin(a + 1.1) * r * 0.95], [q.x + Math.cos(a + 2.2) * r, q.y + Math.sin(a + 2.2) * r * 0.5], r * 0.16 * (0.4 + c), 0.32, col); } break;
    case 'agua': if (capa === 'atras') { const n = 26, x1 = fue ? x0 + s * (0.4 + 5.2 * e) : x0, ar: P2[] = [], es: P2[] = []; const A = fue ? 2.3 * (0.4 + 0.6 * e) : 1.5 * c; for (let i = 0; i <= n; i++) { const w = i / n, x = x1 - s * (1 - w) * (fue ? 4.6 : 1.8) + (fue ? 0 : s * 0.9), h = A * Math.sin(Math.PI * w ** 1.6) * (1 + 0.1 * Math.sin(f * 0.5 + i)) + 0.05, q = P(x + s * (h * 0.34) * w, h, -0.4); ar.push([q.x, q.y]); es.push([q.x, q.y + q.s * (0.12 + 0.12 * rnd(i, Math.floor(f / 3)))]); } const a = P(x1 - s * (fue ? 4.6 : 1.8), 0, -0.4), b = P(x1 + s * 0.5, 0, -0.4); T.pieza([poli([[a.x, a.y], ...ar, [b.x, b.y]])], col[1], 2.4 * esc, 26 * esc); T.mancha(poli([...ar, ...es.reverse()]), '#ffffff', 0.95); } else { orbe(0.1 + 0.34 * c); if (fue) E.chispas(T, P(x0 + s * 5.2 * e, 1.6).x, P(x0 + s * 5.2 * e, 1.6).y, 200 * esc, (f % 10) / 10, f, col, 24); } break;
    case 'luz': if (capa === 'atras') { const q = P(x0, 1.6, -1); g.fillStyle = col[1]; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + f * 0.012, w = 0.05 + 0.03 * Math.sin(f * 0.2 + i); g.globalAlpha = 0.42 * c; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + Math.cos(a - w) * 1600 * esc, q.y + Math.sin(a - w) * 1600 * esc); g.lineTo(q.x + Math.cos(a + w) * 1600 * esc, q.y + Math.sin(a + w) * 1600 * esc); g.fill(); } g.globalAlpha = 1; g.strokeStyle = '#ffffff'; for (const r of [0.9, 1.05, 1.5]) { g.lineWidth = q.s * 0.022; g.globalAlpha = c; g.stroke(elipse(q.x, q.y, q.s * r * c, q.s * r * c)); } g.globalAlpha = 1; } else { orbe(0.12 + 0.42 * c); haz(k, x0, s, tg, col); } break;
    case 'sombra': if (capa === 'atras') { for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.08 + (i / 8) * 0.84), q = P(x0, 0.2, -0.5), r = q.s * (1.1 + rnd(i, sm) * 1.4) * (0.35 + 0.9 * c), ps: P2[] = [], qs: P2[] = []; for (let j = 0; j <= 8; j++) { const t = j / 8, o = Math.sin(f * 0.14 + i * 1.7 + t * 4) * r * 0.14 * t, x = q.x + Math.cos(a) * r * t - Math.sin(a) * o, y = q.y + Math.sin(a) * r * t + Math.cos(a) * o, w = q.s * 0.17 * (1 - t) + 1; ps.push([x - Math.sin(a) * w, y + Math.cos(a) * w]); qs.push([x + Math.sin(a) * w, y - Math.cos(a) * w]); } T.pieza([poli([...ps, ...qs.reverse()])], col[2], 1.6 * esc, 0); } } else { orbe(0.12 + 0.42 * c); haz(k, x0, s, tg, [col[0], col[1], col[2]]); } break;
    case 'metal': if (capa === 'frente' || !fue) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI, r = 1.5, q = fue ? P(x0 + s * (0.6 + 6 * clamp((tg - i * 0.5) / 9)), 0.6 + (i % 6) * 0.32, rnds(i, 3) * 0.6) : P(x0 - Math.cos(a) * r * s * 0.9, 1.1 + Math.sin(a) * r * c, -0.4), an = fue ? (s > 0 ? 0 : Math.PI) : Math.atan2(-0.2, s), l = q.s * 0.42, w = q.s * 0.045; const X = (u: number, v: number): P2 => [q.x + Math.cos(an) * u - Math.sin(an) * v, q.y + Math.sin(an) * u + Math.cos(an) * v]; if (fue && tg - i * 0.5 < 0) continue; T.pieza([poli([X(l, 0), X(l * 0.55, -w), X(-l * 0.5, -w * 0.7), X(-l * 0.5, w * 0.7), X(l * 0.55, w)])], '#e6edf5', 1.7 * esc, w); T.raya(poli([X(-l * 0.5, -w * 1.6), X(-l * 0.5, w * 1.6)], false), 3 * esc, col[1]); } break;
    case 'energia': if (capa === 'frente') { orbe(0.16 + 0.62 * c); haz(k, x0, s, tg, col); } break;
  }
}
/** Rayo que sale de las manos y cruza hasta el rival. */
function haz(k: Kit, x0: number, s: number, tg: number, col: Col): void {
  if (tg < 0) return; const m = mix3(k.sa.pos[Bn.handL]!, k.sa.pos[Bn.handR]!, 0.5), a = k.V.p(add(m, [0.24 * s, 0, 0])), b = k.V.p([x0 + s * (0.8 + 9 * ease.out3(clamp(tg / 8))), m[1], 0]), w = a.s * 0.42 * (1 - 0.7 * smooth((tg - 26) / 12));
  E.rayoEnergia(k.T, [a.x, a.y], [b.x, b.y], w * 0.7, w * 1.35, k.f, col); E.esfera(k.T, a.x, a.y, w * 0.9, k.f, col);
}
/** Fotograma de impacto: dos tonos, siluetas y líneas. */
function cuadroImpacto(k: Kit, tipo: 'claro' | 'oscuro', aA: Aspecto, aD: Aspecto, sem: number[], t0: Toma): void {
  const { T, V, W, H } = k, g = T.g, fon = tipo === 'claro' ? '#ffffff' : '#0c0a12', tin = tipo === 'claro' ? '#0c0a12' : '#ffffff';
  g.fillStyle = fon; g.fillRect(-W, -H, W * 3, H * 3); const c = V.p(mix3(t0.a.ver ? k.sa.pos[Bn.chest]! : k.sd.pos[Bn.chest]!, t0.d.ver ? k.sd.pos[Bn.chest]! : k.sa.pos[Bn.chest]!, 0.55));
  E.lineasFoco(T, W, H, c.x, c.y, Math.min(W, H) * 0.3, k.f, tin, 1.6);
  const q = k.col; g.fillStyle = q[1]; g.globalAlpha = 0.9; const n = 13; const ps: P2[] = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, r = Math.min(W, H) * (i % 2 ? 0.16 : 0.34 + rnd(i, k.f) * 0.22); ps.push([c.x + Math.cos(a) * r, c.y + Math.sin(a) * r]); } g.fill(poli(ps)); g.globalAlpha = 1;
  T.silueta = tin; for (const [e, S, a, sm] of [[t0.d, k.sd, aD, sem[1]!], [t0.a, k.sa, aA, sem[0]!]] as const) if (e.ver && V.p(S.pos[Bn.chest]!).z > 0.35) dibujarFigura(T, V, { asp: a, semilla: sm, s: S, sL: e.pose.sL, sR: e.pose.sR, expr: e.expr, viento: e.viento, fase: k.f, herido: 0, zurdo: e.yaw < 0 }); T.silueta = null;
}
