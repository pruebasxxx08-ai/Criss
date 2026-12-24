// Cabeza anime: contorno, rasgos y pelo colocados en 3D y dibujados en plano,
// para que el mismo personaje se reconozca de frente, de perfil, desde arriba o de espaldas.
import type { Aspecto, Complexion, Peinado } from '../nucleo/tipos';
import { type Q4, type V3, Rng, TAU, add, clamp, hashString, lerp, mix3, mul, norm, qrot, sub } from './mates';
import { type P2, type Trazo, type Vista, blando, casco, circulo, curva, elipse, poli, tono, tonoPiel } from './trazo';

export type Boca = 'cerrada' | 'dientes' | 'grito' | 'sonrisa' | 'mueca' | 'habla' | 'abierta';
export interface Expr { ojos: number; ceja: number; boca: Boca; pupila: number; mirar: P2; habla?: number }
export const EXPR: Record<'calma' | 'furia' | 'grito' | 'esfuerzo' | 'dolor' | 'burla' | 'sorpresa' | 'cansado' | 'fuera', Expr> = {
  calma: { ojos: 0.86, ceja: 0.15, boca: 'cerrada', pupila: 1, mirar: [0, 0] },
  furia: { ojos: 0.92, ceja: 1, boca: 'dientes', pupila: 0.86, mirar: [0, 0] },
  grito: { ojos: 1, ceja: 1, boca: 'grito', pupila: 0.8, mirar: [0, 0] },
  esfuerzo: { ojos: 0.66, ceja: 0.9, boca: 'dientes', pupila: 0.9, mirar: [0, -0.2] },
  dolor: { ojos: 0.12, ceja: -0.5, boca: 'dientes', pupila: 1, mirar: [0, 0] },
  burla: { ojos: 0.72, ceja: 0.5, boca: 'sonrisa', pupila: 1, mirar: [0.3, 0] },
  sorpresa: { ojos: 1.24, ceja: -0.6, boca: 'abierta', pupila: 0.62, mirar: [0, 0] },
  cansado: { ojos: 0.5, ceja: -0.1, boca: 'mueca', pupila: 1, mirar: [0, -0.3] },
  fuera: { ojos: 0.04, ceja: -0.3, boca: 'cerrada', pupila: 1, mirar: [0, 0] },
};

interface Mechon { r: V3; t: V3; k: V3; w: number; wb: number; lap: number; punta: number }
interface Pelo { m: Mechon[]; bolas: { c: V3; r: number }[]; casq: number }

const QUIJADA: Record<Complexion, [number, number]> = { femenino: [0.82, 0.94], delgado: [0.9, 1.02], atletico: [0.96, 1.04], musculoso: [1.05, 1.08], coloso: [1.22, 1.12] };

const CRANEO: V3[] = [];
for (let i = 0; i < 7; i++) for (let j = 0; j < 14; j++) {
  const el = ((i + 0.5) / 7 - 0.5) * Math.PI, az = (j / 14) * TAU;
  CRANEO.push([Math.cos(el) * Math.sin(az) * 0.86, 0.17 + Math.sin(el) * 0.88, -0.1 + Math.cos(el) * Math.cos(az) * 0.98]);
}
/** Punto sobre el cráneo según rumbo (0 = frente, + = su izquierda) y altura. */
const craneo = (az: number, el: number, k = 1): V3 => [Math.cos(el) * Math.sin(az) * 0.87 * k, 0.17 + Math.sin(el) * 0.89 * k, -0.1 + Math.cos(el) * Math.cos(az) * 0.99 * k];
/** Altura del nacimiento del pelo según el rumbo. */
const linea = (az: number): number => { const c = Math.cos(az); return c > 0 ? lerp(-0.12, 0.5, c ** 0.8) : lerp(-0.12, -0.78, (-c) ** 0.7); };

const memoria = new Map<string, Pelo>();
function pelo(p: Peinado, semilla: number): Pelo {
  const clave = p + semilla;
  const ya = memoria.get(clave); if (ya) return ya;
  const R = new Rng(semilla), m: Mechon[] = [], bolas: Pelo['bolas'] = [];
  const casquete = (k: number, largo = 0, n = 18) => {
    for (let i = 0; i < n; i++) {
      const az = (i / n) * TAU + 0.09, h = linea(az) - largo * (0.6 + R.next() * 0.7);
      m.push({ r: craneo(az, 1.32, k), t: craneo(az, h, k * 1.01), k: mul(sub(craneo(az, 0.72, k * 1.13), mix3(craneo(az, 1.32, k), craneo(az, h, k), 0.5)), 1), w: 0.3, wb: 0.12, lap: 0, punta: 0.25 });
    }
  };
  /** Púa: sale del cráneo en (rumbo, altura) hacia una dirección. */
  const pua = (az: number, el: number, dir: V3, largo: number, w: number, cur: V3 = [0, 0, 0], lap = 0.25, punta = 0) => {
    const r = craneo(az, el, 0.94), t = add(r, mul(norm(dir), largo));
    m.push({ r, t, k: cur, w: w * 0.62, wb: w, lap: lap * largo, punta });
  };
  const flequillo = (n: number, ancho: number, largo: number, caos: number, y = 0.72) => {
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1, az = u * ancho;
      pua(az, y, [u * 0.42 + (R.next() - 0.5) * caos, -1, 0.52 - Math.abs(u) * 0.3], largo * (0.8 + R.next() * 0.45), 0.2, [u * 0.06, 0.05, 0.16], 0.12);
    }
  };
  const cola = (o: V3, fin: V3, n: number, w: number, lap: number) => {
    for (let i = 0; i < n; i++) {
      const j = (i / Math.max(1, n - 1)) * 2 - 1, t: V3 = [fin[0] + j * 0.32 + (R.next() - 0.5) * 0.14, fin[1] + R.next() * 0.5, fin[2] - Math.abs(j) * 0.1];
      m.push({ r: add(o, [j * 0.07, 0, 0]), t, k: [j * 0.24, 0.3, -0.3], w, wb: w * 0.45, lap, punta: 0 });
    }
  };
  switch (p) {
    case 'puas':
      casquete(1.02);
      for (let i = 0; i < 15; i++) { const az = (i / 15) * TAU + 0.2, c = Math.cos(az); pua(az, 0.62 + R.next() * 0.3, [Math.sin(az) * 0.95, 0.95 + R.next() * 0.3, c * 0.5 - 0.35], 0.72 + R.next() * 0.34, 0.26, [Math.sin(az) * 0.05, -0.04, 0]); }
      for (let i = 0; i < 6; i++) pua((i / 6) * TAU, 1.2, [Math.sin(i * 1.9) * 0.6, 1.2, -0.4 + Math.cos(i * 2.3) * 0.4], 0.86 + R.next() * 0.25, 0.25);
      flequillo(5, 0.72, 0.62, 0.5); break;
    case 'melena_puas':
      casquete(1.03);
      for (let i = 0; i < 20; i++) { const az = Math.PI + ((i / 19) * 2 - 1) * 2.0, s = Math.sin(az); pua(az, 0.2 + R.next() * 0.75, [s * 0.75, -0.25 + R.next() * 0.55, -1], 1.35 + R.next() * 0.95, 0.34, [s * 0.16, 0.3, -0.12], 0.32); }
      for (let i = 0; i < 9; i++) { const az = (i / 9) * TAU; pua(az, 0.95, [Math.sin(az) * 0.7, 0.9, -0.55 + Math.cos(az) * 0.2], 0.62 + R.next() * 0.3, 0.26); }
      flequillo(5, 0.78, 0.74, 0.5); break;
    case 'corto':
      casquete(1.05, 0.05);
      for (let i = 0; i < 12; i++) { const az = (i / 12) * TAU; pua(az, 0.7, [Math.sin(az) * 0.8, 0.45, Math.cos(az) * 0.7], 0.26, 0.24); }
      flequillo(6, 0.75, 0.36, 0.3, 0.85); break;
    case 'revuelto':
      casquete(1.07, 0.08);
      for (let i = 0; i < 20; i++) { const az = (i / 20) * TAU; pua(az, 0.15 + R.next() * 0.9, [Math.sin(az) + (R.next() - 0.5), 0.15 + R.next() * 0.75, Math.cos(az) * 0.8 - 0.1], 0.42 + R.next() * 0.26, 0.27, [0, 0.1, 0]); }
      flequillo(7, 0.95, 0.68, 0.7, 0.8); break;
    case 'largo':
      casquete(1.06);
      for (let i = 0; i < 15; i++) { const az = Math.PI + ((i / 14) * 2 - 1) * 1.75, s = Math.sin(az), c = Math.cos(az); m.push({ r: craneo(az, 0.35, 1.02), t: [s * 1.02, -3.05 - R.next() * 0.45, -0.35 + c * 0.55], k: [s * 0.36, 0.5, c * 0.24], w: 0.26, wb: 0.3, lap: 0.62, punta: 0.1 }); }
      for (const s of [-1, 1]) m.push({ r: craneo(s * 1.05, 0.5, 1.02), t: [s * 0.86, -1.45, 0.42], k: [s * 0.2, 0.25, 0.1], w: 0.15, wb: 0.2, lap: 0.35, punta: 0 });
      flequillo(6, 0.8, 0.7, 0.25); break;
    case 'coleta': case 'trenza': {
      casquete(1.03);
      const alto = p === 'coleta', o: V3 = alto ? [0, 0.72, -1] : [0, -0.42, -0.98];
      bolas.push({ c: o, r: 0.2 });
      if (alto) cola(o, [0, -1.75, -1.55], 5, 0.26, 0.6);
      else for (let i = 0; i < 9; i++) { const y = -0.62 - i * 0.33, z = -1.02 - Math.sin(i * 0.35) * 0.16; m.push({ r: [0, y + 0.24, z], t: [i % 2 ? 0.12 : -0.12, y - 0.2, z], k: [i % 2 ? 0.2 : -0.2, 0, 0], w: 0.2 - i * 0.011, wb: 0.12, lap: 0.075 * i, punta: 0.4 }); }
      for (const s of [-1, 1]) m.push({ r: craneo(s * 0.95, 0.55, 1), t: [s * 0.82, -0.95, 0.5], k: [s * 0.2, 0.15, 0.1], w: 0.1, wb: 0.13, lap: 0.2, punta: 0 });
      flequillo(4, 0.6, 0.62, 0.4); break;
    }
    case 'dos_coletas':
      casquete(1.04);
      for (const s of [-1, 1]) { const o: V3 = [s * 0.86, 0.55, -0.35]; bolas.push({ c: o, r: 0.17 }); for (let i = 0; i < 4; i++) m.push({ r: o, t: [s * (1.35 + i * 0.13), -1.9 + R.next() * 0.6, -0.45 - i * 0.06], k: [s * 0.62, 0.5, -0.1], w: 0.22, wb: 0.1, lap: 0.55, punta: 0 }); }
      flequillo(6, 0.8, 0.66, 0.25); break;
    case 'rapado': casquete(1.0); break;
    case 'calvo': break;
    case 'cresta':
      casquete(1.0);
      for (let i = 0; i < 9; i++) { const el = lerp(0.75, 2.5, i / 8), c: V3 = [0, 0.2 + Math.sin(el) * 0.9, -0.08 + Math.cos(el) * 0.96]; m.push({ r: c, t: add(c, mul(norm([0, Math.sin(el) + 0.35, Math.cos(el) - 0.35]), 0.72 + R.next() * 0.2)), k: [0, 0, 0], w: 0.2, wb: 0.26, lap: 0.12, punta: 0 }); } break;
    case 'bob':
      casquete(1.09);
      for (let i = 0; i < 15; i++) { const az = Math.PI + ((i / 14) * 2 - 1) * 2.15, s = Math.sin(az), c = Math.cos(az); m.push({ r: craneo(az, 0.45, 1.06), t: [s * 0.78, -0.92 - R.next() * 0.1, c * 0.72 - 0.05], k: [s * 0.42, 0.12, c * 0.34], w: 0.26, wb: 0.26, lap: 0.16, punta: 0.25 }); }
      flequillo(8, 0.72, 0.6, 0.08, 0.8); break;
    case 'rastas':
      casquete(1.05);
      for (let i = 0; i < 19; i++) { const az = Math.PI + ((i / 18) * 2 - 1) * 2.35, s = Math.sin(az), c = Math.cos(az); m.push({ r: craneo(az, 0.6, 1.02), t: [s * 1.12, -1.35 - R.next() * 0.65, c * 0.86 - 0.18], k: [s * 0.5, 0.42, c * 0.36], w: 0.105, wb: 0.12, lap: 0.34, punta: 0.8 }); } break;
    case 'mono':
      casquete(1.03); bolas.push({ c: [0, 1.36, -0.3], r: 0.36 });
      for (let i = 0; i < 4; i++) pua(Math.PI + (i - 1.5) * 0.7, 1.35, [(i - 1.5) * 0.5, 0.8, -0.5], 0.6, 0.16);
      for (const s of [-1, 1]) m.push({ r: craneo(s * 0.9, 0.55, 1), t: [s * 0.88, -0.85, 0.42], k: [s * 0.22, 0.1, 0.12], w: 0.09, wb: 0.13, lap: 0.22, punta: 0 }); break;
    case 'flequillo':
      casquete(1.07, 0.1);
      for (let i = 0; i < 11; i++) { const az = Math.PI + ((i / 10) * 2 - 1) * 1.7, s = Math.sin(az); pua(az, 0.05 + R.next() * 0.15, [s * 0.5, -1, Math.cos(az) * 0.6], 0.5, 0.24); }
      for (let i = 0; i < 5; i++) m.push({ r: craneo(0.35 - i * 0.12, 0.95, 1.02), t: [-0.28 - i * 0.15, -0.5 - R.next() * 0.22, 0.98 - i * 0.12], k: [-0.05, 0.22, 0.26], w: 0.2, wb: 0.2, lap: 0.14, punta: 0 });
      pua(0.62, 0.8, [0.7, -1, 0.35], 0.72, 0.2, [0.1, 0.05, 0.1]); break;
    case 'rizado':
      casquete(1.05);
      for (let i = 0; i < 26; i++) { const el = Math.asin(lerp(-0.35, 0.98, (i + 0.5) / 26)), az = i * 2.39996; if (Math.cos(az) > 0.35 && el < 0.55) continue; bolas.push({ c: craneo(az, el, 1.13), r: 0.3 + R.next() * 0.09 }); } break;
    case 'asimetrico':
      casquete(1.05, 0.04);
      for (let i = 0; i < 9; i++) { const az = 0.75 + i * 0.26, s = Math.sin(az), c = Math.cos(az); m.push({ r: craneo(az, 0.5, 1.04), t: [s * 0.98 + 0.06, -0.72 - (1 - i / 9) * 0.5, c * 0.8], k: [s * 0.42, 0.18, c * 0.32], w: 0.22, wb: 0.24, lap: 0.2, punta: 0.05 }); }
      for (let i = 0; i < 9; i++) { const az = -0.9 - i * 0.26; pua(az, 0.12, [Math.sin(az) * 0.5, -1, Math.cos(az) * 0.5], 0.42, 0.22); }
      for (let i = 0; i < 10; i++) m.push({ r: [-0.72, 0.02 - i * 0.29 + 0.18, -0.62], t: [-0.74 + (i % 2 ? 0.08 : -0.08), -0.1 - i * 0.29 - 0.16, -0.64], k: [i % 2 ? 0.14 : -0.14, 0, 0], w: 0.12, wb: 0.08, lap: 0.06 * i, punta: 0.4 });
      flequillo(6, 0.85, 0.72, 0.45); break;
  }
  const o = { m, bolas, casq: 1 };
  if (memoria.size > 60) memoria.clear();
  memoria.set(clave, o);
  return o;
}

export interface CabezaIn {
  /** Centro del cráneo en pantalla y radio en píxeles. */
  x: number; y: number; r: number;
  q: Q4; asp: Aspecto; semilla: number; expr: Expr;
  /** Desplazamiento de las puntas del pelo, en radios de cabeza y ejes del mundo. */
  viento: V3; fase: number; herido: number; brillo: number;
  /** Color de luz de aura sobre el borde. */
  halo?: string | undefined;
}

export interface CapaPelo { atras: () => void; delante: () => void }

/** Prepara la cabeza y devuelve sus dos capas: lo que va tras el cuerpo y lo que va delante. */
export function cabeza(T: Trazo, V: Vista, h: CabezaIn): CapaPelo {
  const { asp } = h, R = h.r, g = T.g;
  const P = (v: V3): P2 & { 2?: number } => { const d = V.dir(qrot(h.q, v)); const o = [h.x + d[0] * R, h.y - d[1] * R] as P2 & { 2?: number }; o[2] = d[2]; return o; };
  const hacia = (n: V3): number => V.dir(qrot(h.q, n))[2];
  const w = clamp(R * 0.045, 0.8 * T.esc, 6 * T.esc) * (T.modo === 'lapiz' ? 0.72 : 1);
  const [qw, ql] = QUIJADA[asp.complexion];
  const fem = asp.complexion === 'femenino';
  const cPelo = tono(asp.pelo), cPiel = tonoPiel(asp.piel);

  // ---- pelo ----
  const K = pelo(asp.peinado, h.semilla), vie = qrot([-h.q[0], -h.q[1], -h.q[2], h.q[3]], h.viento);
  const forma = (m: Mechon, i: number): { p: Path2D; borde: Path2D; z: number } => {
    const on = Math.sin(h.fase * 0.5 + i * 1.7) * 0.12 * m.lap;
    const t3 = add(m.t, [vie[0] * m.lap + on, vie[1] * m.lap + Math.abs(on) * 0.4, vie[2] * m.lap]);
    const c3 = add(add(mix3(m.r, t3, 0.5), m.k), mul(vie, m.lap * 0.18));
    const a = P(m.r), b = P(t3), c = P(c3);
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const wb = m.wb * R, wm = m.w * R * 1.25, wt = m.punta * m.w * R;
    const p = new Path2D();
    p.moveTo(a[0] + nx * wb, a[1] + ny * wb);
    p.quadraticCurveTo(c[0] + nx * wm, c[1] + ny * wm, b[0] + nx * wt, b[1] + ny * wt);
    if (wt > 0.4) p.quadraticCurveTo(b[0] + (dx / L) * wt * 1.3, b[1] + (dy / L) * wt * 1.3, b[0] - nx * wt, b[1] - ny * wt);
    p.quadraticCurveTo(c[0] - nx * wm, c[1] - ny * wm, a[0] - nx * wb, a[1] - ny * wb);
    p.quadraticCurveTo(a[0] - (dx / L) * wb * 0.7, a[1] - (dy / L) * wb * 0.7, a[0] + nx * wb, a[1] + ny * wb);
    p.closePath();
    // Borde abierto: empieza lejos de la raíz para que los mechones nazcan del pelo sin costura.
    const borde = new Path2D(), qd = (s: number, u: number): P2 => { const v = 1 - u, x0 = a[0] + nx * wb * s, y0 = a[1] + ny * wb * s, x1 = c[0] + nx * wm * s, y1 = c[1] + ny * wm * s, x2 = b[0] + nx * wt * s, y2 = b[1] + ny * wt * s; return [v * v * x0 + 2 * v * u * x1 + u * u * x2, v * v * y0 + 2 * v * u * y1 + u * u * y2]; };
    for (const s of [1, -1]) for (let j = 0; j <= 8; j++) { const e = qd(s, 0.3 + (j / 8) * 0.7); if (j) borde.lineTo(e[0], e[1]); else borde.moveTo(e[0], e[1]); }
    return { p, borde, z: ((a[2] ?? 0) * 0.62 + (b[2] ?? 0) * 0.38) };
  };
  const fs = K.m.map((m, i) => ({ ...forma(m, i), m }));
  const bs = K.bolas.map((b) => { const c = P(b.c); return { p: circulo(c[0], c[1], b.r * R), z: c[2] ?? 0, r: b.r * R }; });
  const del = fs.filter((f) => f.z > -0.12).sort((a, b) => a.z - b.z), atr = fs.filter((f) => f.z <= -0.12).sort((a, b) => a.z - b.z);
  const bDel = bs.filter((b) => b.z > 0.1), bAtr = bs.filter((b) => b.z <= 0.1);
  const rapado = asp.peinado === 'rapado' || asp.peinado === 'cresta';

  const capa = (ms: typeof fs, bo: typeof bs, fondo: boolean) => {
    const ps = [...ms.map((f) => f.p), ...bo.map((b) => b.p)];
    if (!ps.length) return;
    if (h.halo && !T.silueta && T.modo === 'color') T.contorno(ps, w + R * 0.055, h.halo);
    T.contorno(ps, w);
    T.relleno(ps, fondo ? cPelo.sombra : cPelo.base);
    if (T.silueta) return;
    // Los mechones sueltos se pintan de atrás adelante: cada uno tapa las líneas del anterior.
    const fino = R > 15 * T.esc;
    for (const f of ms) if (f.m.lap > 0) { T.relleno([f.p], fondo ? cPelo.sombra : cPelo.base); if (!fondo) T.sombra(f.p, cPelo.sombra, R * 0.15); if (fino) T.raya(f.borde, w * 0.95); }
    for (const b of bo) { T.relleno([b.p], fondo ? cPelo.sombra : cPelo.base); if (!fondo) T.sombra(b.p, cPelo.sombra, b.r * 0.4); T.raya(b.p, w * 0.95); }
    if (!fondo && !rapado && R > 20 * T.esc && asp.peinado !== 'rizado') {
      // Brillo en banda, partido por mechones.
      g.save(); const cl = new Path2D(); for (const f of ms) cl.addPath(f.p); g.clip(cl);
      const c = P([T.luz[0] * -0.0, 0.86, 0.42]);
      if ((c[2] ?? 0) > 0) {
        const ban = new Path2D(), n = 11;
        for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, q = P(craneo(u * 1.05, 0.86 - Math.abs(u) * 0.12 + (i % 2 ? 0.07 : -0.03), 1.1)); if (i) ban.lineTo(q[0], q[1]); else ban.moveTo(q[0], q[1]); }
        g.globalAlpha = T.modo === 'lapiz' ? 0.35 : 0.75; g.strokeStyle = cPelo.luz; g.lineWidth = R * 0.07; g.lineJoin = 'miter'; g.stroke(ban); g.globalAlpha = 1;
      }
      g.restore();
    }
  };

  const atras = () => {
    capa(atr, bAtr, true);
    if (asp.extras.includes('orejas')) oreja(-1), oreja(1);
  };
  const oreja = (s: number) => {
    const a = P([s * 0.62, 0.78, 0.05]), b = P([s * 0.98, 1.72, -0.05]), c = P([s * 0.2, 1.02, 0.1]);
    const p = blando([a, [lerp(a[0], b[0], 0.7), lerp(a[1], b[1], 0.55)], b, [lerp(c[0], b[0], 0.6), lerp(c[1], b[1], 0.6)], c]);
    T.pieza([p], asp.pelo, w, R * 0.12);
  };

  // ---- cara ----
  const delante = () => {
    const fr: V3[] = [];
    for (const s of [-1, 1]) fr.push([s * 0.76, -0.12, 0.4], [s * 0.72 * qw, -0.4, 0.16], [s * 0.62 * qw, -0.62, 0.08], [s * 0.56 * qw, -0.7, 0.26], [s * 0.33 * qw, -0.9 * ql, 0.44], [s * 0.12 * qw, -0.99 * ql, 0.56], [s * 0.42, -0.2, 0.8]);
    fr.push([0, -0.62 * ql, 0.84], [0, -0.1, 0.92], [0, -0.86 * ql, 0.74]);
    const cara = blando(casco([...CRANEO, ...fr].map(P)));
    const nz = poli(casco([[0, -0.02, 0.88], [0, -0.33, 1.08], [0, -0.38, 1.06], [0, -0.46, 0.88], [0.09, -0.36, 0.84], [-0.09, -0.36, 0.84]].map((v) => P(v as V3))));
    const orejas: Path2D[] = [];
    const lado = (s: number) => { const c = P([s * 0.88, -0.16, -0.04]), n = hacia([s, 0, 0]); const rx = R * (0.06 + 0.1 * Math.abs(hacia([0, 0, 1]) < 0.98 ? n : 0)), up = V.dir(qrot(h.q, [0, 1, 0])); return { p: elipse(c[0], c[1], Math.max(R * 0.07, rx), R * 0.23, Math.atan2(-up[1], up[0]) + Math.PI / 2), n }; };
    const l1 = lado(1), l2 = lado(-1);
    for (const l of [l1, l2]) if (l.n <= 0.25) orejas.push(l.p);
    const frente = hacia([0, 0, 1]);
    if (h.halo && !T.silueta && T.modo === 'color') T.contorno([cara], w + R * 0.055, h.halo);
    T.contorno([...orejas, cara, ...(frente < 0.94 && frente > -0.35 ? [nz] : [])], w);
    T.relleno([...orejas, cara, ...(frente < 0.94 && frente > -0.35 ? [nz] : [])], asp.piel);
    for (const l of [l1, l2]) if (l.n > 0.25) { T.contorno([l.p], w * 0.8); T.relleno([l.p], asp.piel); if (R > 22 * T.esc) { const c = P([(l === l1 ? 1 : -1) * 0.9, -0.16, -0.02]); T.raya(elipse(c[0], c[1], R * 0.05, R * 0.12), w * 0.6, cPiel.sombra); } }
    if (!T.silueta) {
      g.save(); g.clip(cara);
      // Sombra del pelo sobre la frente y del lado opuesto a la luz.
      T.sombra(cara, cPiel.sombra, R * 0.13);
      if (asp.peinado !== 'calvo' && frente > 0) { g.save(); g.translate(R * 0.02, R * 0.12); for (const f of del) T.mancha(f.p, cPiel.sombra, 1); g.restore(); }
      rasgos(cara, frente);
      g.restore();
    }
    if (asp.extras.includes('barba') && frente > -0.3) {
      // Dos mitades: de perfil solo se ve una y no se aplasta.
      const mit = (k: number): Path2D => curva(([[k * 0.78, -0.16, 0.06], [k * 0.74 * qw, -0.42, 0.24], [k * 0.34, -0.5 * ql, 0.76], [k * 0.12, -0.44 * ql, 0.9], [0, -0.475 * ql, 0.92], [0, -1.0 * ql, 0.84], [0, -1.4 * ql, 0.62], [k * 0.2, -1.16 * ql, 0.56], [k * 0.5 * qw, -1.08 * ql, 0.36], [k * 0.74 * qw, -0.72, 0.12]] as V3[]).map(P), true);
      const p = new Path2D(); for (const k of [-1, 1]) if (hacia([k * 0.8, 0, 0.6]) > 0) p.addPath(mit(k));
      T.contorno([p], w * 0.9); T.relleno([p], asp.pelo); T.sombra(p, cPelo.sombra, R * 0.1);
      if (!T.silueta) { g.save(); g.clip(p); boca(frente); g.restore(); }
    }
    if (asp.peinado !== 'calvo') capa(del, bDel, false);
    if (!T.silueta && frente > -0.1 && R > 26 * T.esc) cejas(true);
    complementos(frente);
  };

  const EJ: Record<Aspecto['mirada'], [number, number, number]> = { feroz: [0.78, 0.05, 1.02], sereno: [0.86, 0.015, 0.98], frio: [0.66, 0.03, 1.04], vivo: [1.16, 0.0, 1.02] };
  const [ejh0, tilt, ejw] = EJ[asp.mirada], ejh = ejh0 * (fem ? 1.22 : 1);
  const E = h.expr;
  /** Punto en la cara: u hacia fuera, v hacia arriba, medido desde el ojo del lado s. */
  const ojoP = (s: number, u: number, v: number): P2 => { const a = 0.4; return P([s * (0.355 + Math.cos(a) * u), -0.17 + v, 0.77 - Math.sin(a) * u - Math.max(0, -u) * 0.02]); };
  const boP = (u: number, v: number): P2 => P([u, -0.66 * ql + v, 0.83 - Math.abs(u) * 0.55]);

  const cejas = (transparente: boolean) => {
    for (const s of [-1, 1]) {
      if (hacia([s * 0.36, 0, 0.93]) < 0.12) continue;
      if (asp.extras.includes('parche') && s < 0) continue;
      const c = E.ceja, y0 = 0.235 - c * 0.085 + (fem ? 0.02 : 0), y1 = 0.255 + c * 0.05, g0 = (fem ? 0.024 : 0.042) * (asp.complexion === 'coloso' ? 1.5 : 1);
      const p = blando([ojoP(s, -0.25, y0 - g0), ojoP(s, 0.02, (y0 + y1) / 2 + 0.035 - g0 * 0.7), ojoP(s, 0.27, y1 - 0.01), ojoP(s, 0.02, (y0 + y1) / 2 + 0.035 + g0), ojoP(s, -0.25, y0 + g0)]);
      T.mancha(p, asp.peinado === 'calvo' || asp.peinado === 'rapado' ? T.tinta : cPelo.sombra, transparente ? 0.55 : 1);
      if (!transparente && R > 40 * T.esc) T.raya(p, w * 0.35);
    }
  };

  const boca = (frente: number) => {
    const det = R / T.esc;
    if (det < 12) return;
    if (frente > 0.05 && !asp.extras.includes('mascara')) {
      const lw = Math.max(0.9, R * 0.028);
      let b = E.boca, k = 1;
      if (b === 'habla') { k = clamp(E.habla ?? 0.5); if (k < 0.18) b = 'cerrada'; }
      if (b === 'cerrada') T.raya(curva([boP(-0.13, 0.0), boP(0, -0.018), boP(0.13, 0.0)]), lw);
      else if (b === 'sonrisa') { T.raya(curva([boP(-0.13, -0.015), boP(0.02, -0.03), boP(0.2, 0.055)]), lw); T.raya(poli([boP(0.2, 0.08), boP(0.215, 0.03)], false), lw * 0.8); }
      else if (b === 'mueca') { T.raya(curva([boP(-0.15, 0.03), boP(-0.02, -0.005), boP(0.13, -0.045)]), lw); T.raya(poli([boP(-0.05, -0.08), boP(0.05, -0.09)], false), lw * 0.7, cPiel.sombra); }
      else if (b === 'dientes') {
        const p = blando([boP(-0.21, 0.06), boP(0, 0.075), boP(0.21, 0.06), boP(0.18, -0.075), boP(0, -0.095), boP(-0.18, -0.075)]);
        T.mancha(p, '#ffffff'); T.raya(p, lw); T.raya(curva([boP(-0.18, -0.005), boP(0, -0.012), boP(0.18, -0.005)]), lw * 0.7);
        if (det > 30) for (const u of [-0.09, 0, 0.09]) T.raya(poli([boP(u, 0.055), boP(u, -0.075)], false), lw * 0.45);
      } else {
        const gr = b === 'grito' ? 1 : b === 'habla' ? 0.32 + k * 0.4 : 0.62, an = b === 'grito' ? 0.2 : 0.12;
        const pts: P2[] = [boP(-an, 0.07), boP(0, 0.1), boP(an, 0.07), boP(an * 0.86, -0.13 * gr), boP(0, -0.27 * gr), boP(-an * 0.86, -0.13 * gr)];
        const p = curva(pts, true); T.mancha(p, '#561722'); g.save(); g.clip(p);
        T.mancha(curva([boP(-an * 0.8, -0.18 * gr), boP(0, -0.12 * gr), boP(an * 0.8, -0.18 * gr), boP(0, -0.34 * gr)], true), '#d9636c');
        T.mancha(poli([boP(-an, 0.12), boP(an, 0.12), boP(an * 0.86, 0.035), boP(-an * 0.86, 0.035)]), '#ffffff'); g.restore(); T.raya(p, lw);
      }
    }
  };

  const rasgos = (_cara: Path2D, frente: number) => {
    if (frente < -0.15) return;
    const det = R / T.esc;
    if (asp.extras.includes('marcas')) for (const s of [-1, 1]) if (hacia([s * 0.5, 0, 0.8]) > 0.1) { T.mancha(blando([ojoP(s, -0.02, -0.2), ojoP(s, 0.1, -0.2), ojoP(s, 0.07, -0.46), ojoP(s, 0.03, -0.5)]), asp.aura, 0.95); }
    if (fem || asp.mirada === 'vivo') for (const s of [-1, 1]) if (hacia([s * 0.5, 0, 0.8]) > 0.1) { const c = ojoP(s, 0.05, -0.26); T.mancha(elipse(c[0], c[1], R * 0.12, R * 0.05), '#ef7f78', 0.28); }
    // Ojos
    for (const s of [-1, 1]) {
      const n = hacia([s * 0.36, 0, 0.93]);
      if (n < 0.1) continue;
      if (asp.extras.includes('parche') && s < 0) {
        T.mancha(blando([ojoP(s, -0.27, 0.12), ojoP(s, 0.0, 0.2), ojoP(s, 0.28, 0.12), ojoP(s, 0.24, -0.16), ojoP(s, 0, -0.27), ojoP(s, -0.24, -0.16)]), '#1d1a22', 1);
        T.raya(curva([P([-0.9, 0.42, 0.3]), ojoP(s, 0, 0.18), P([0.5, 0.7, 0.62])]), w * 1.3); continue;
      }
      const ab = E.ojos, up = 0.155 * ejh, dn = 0.125 * ejh, o = Math.max(0.03, ab);
      const ti = tilt + E.ceja * 0.022;
      const L = (u: number, v: number) => ojoP(s, u * ejw, v);
      const inn = L(-0.2, -0.045 - ti), out = L(0.225, 0.03 + ti);
      if (det < 15) { T.raya(curva([inn, L(0, up * o * 0.7), out]), Math.max(w * 1.2, R * 0.1)); if (ab > 0.3) { const c = L(0, -0.02); T.mancha(circulo(c[0], c[1], R * 0.07), T.tinta); } continue; }
      if (ab < 0.2) { T.raya(curva([inn, L(-0.02, -0.075), out]), R * 0.055); T.raya(curva([L(0.1, -0.04), L(0.2, -0.09)]), R * 0.03); continue; }
      const sup: P2[] = [inn, L(-0.12, up * 0.72 * o), L(0.02, up * o), L(0.15, up * 0.74 * o + ti * 0.6), out];
      const inf: P2[] = [out, L(0.15, -dn * 0.74), L(-0.02, -dn), L(-0.14, -dn * 0.72), inn];
      const blanco = new Path2D(); curva(sup, false, blanco); const q = new Path2D(); curva([...sup, ...inf.slice(1)], true, q);
      T.mancha(q, T.modo === 'lapiz' ? '#ffffff' : '#f7f6fb', 1);
      g.save(); g.clip(q);
      const mx = E.mirar[0] * 0.07 * s, my = E.mirar[1] * 0.05, ir = 0.104 * (fem ? 1.12 : 1) * E.pupila, iv = 0.146 * (ejh > 1 ? 1.06 : 0.96) * E.pupila;
      const c = L(-0.005 + mx, 0.0 + my), ex = L(-0.005 + mx + ir, my), ey = L(-0.005 + mx, my + iv);
      const rx = Math.max(1, Math.hypot(ex[0] - c[0], ex[1] - c[1])), ry = Math.max(1, Math.hypot(ey[0] - c[0], ey[1] - c[1])), rot = Math.atan2(ey[1] - c[1], ey[0] - c[0]) + Math.PI / 2;
      const oj = tono(asp.ojos);
      T.mancha(elipse(c[0], c[1], rx, ry, rot), T.modo === 'lapiz' ? '#3a4678' : oj.base, 1);
      T.mancha(elipse(c[0], c[1] - ry * 0.42, rx * 1.05, ry * 0.78, rot), oj.sombra, 0.95);
      if (det > 26) T.mancha(elipse(c[0], c[1] + ry * 0.52, rx * 0.62, ry * 0.34, rot), oj.luz, 0.9);
      T.mancha(elipse(c[0], c[1] - ry * 0.04, rx * 0.44, ry * 0.46, rot), '#120f18', 1);
      T.raya(elipse(c[0], c[1], rx, ry, rot), Math.max(1, R * 0.018));
      // Sombra del párpado y brillos
      g.save(); g.translate(0, R * 0.045); T.mancha(poli([...sup, L(0.3, 0.4), L(-0.3, 0.4)]), oj.sombra, 0.28); g.restore();
      if (ab > 0.35) { T.mancha(elipse(c[0] - rx * 0.36, c[1] - ry * 0.4, rx * 0.34, ry * 0.26), '#ffffff', 1); if (det > 26) T.mancha(circulo(c[0] + rx * 0.4, c[1] + ry * 0.44, rx * 0.15), '#ffffff', 0.95); }
      g.restore();
      // Pestaña superior: trazo que engorda hacia fuera
      const gr = fem ? 0.06 : 0.044, pest: P2[] = [inn, L(-0.12, up * 0.72 * o + gr * 0.5), L(0.02, up * o + gr), L(0.16, up * 0.76 * o + ti * 0.6 + gr * 1.1), L(fem ? 0.32 : 0.27, 0.07 + ti * 1.7)];
      const pp = new Path2D(); curva([...pest, ...[...sup].reverse()], true, pp); T.mancha(pp, T.tinta, 1);
      if (fem && det > 24) for (const k of [0.17, 0.225]) { const a = L(k, up * 0.6 * o + ti), b = L(k + 0.1, up * 0.6 * o + ti + 0.075); T.raya(poli([a, b], false), R * 0.026); }
      T.raya(curva([L(0.2, -dn * 0.45), L(0.1, -dn * 0.95), L(-0.04, -dn * 1.06)]), Math.max(0.8, R * 0.018));
      if (det > 34) T.raya(curva([L(-0.13, up * o + 0.05), L(0.03, up * o + 0.098), L(0.2, up * 0.7 * o + 0.09)]), Math.max(0.8, R * 0.015), cPiel.sombra);
    }
    cejas(false);
    // Ceño y nariz
    if (E.ceja > 0.75 && det > 22 && frente > 0.4) for (const s of [-1, 1]) T.raya(poli([P([s * 0.05, 0.05, 0.95]), P([s * 0.075, -0.07, 0.95])], false), Math.max(0.8, R * 0.022));
    if (det > 14) {
      const sg = T.luz[0] <= 0 ? 1 : -1, sl = V.dir(qrot(h.q, [1, 0, 0]))[0] >= 0 ? sg : -sg;
      T.mancha(poli([P([0, -0.3, 1.06]), P([sl * 0.075, -0.42, 0.96]), P([0, -0.425, 0.98])]), cPiel.sombra, 1);
      T.raya(curva([P([sl * 0.012, -0.32, 1.07]), P([sl * 0.05, -0.4, 1.02]), P([0, -0.43, 0.99])]), Math.max(0.8, R * 0.022));
    }
    if (!asp.extras.includes('barba')) boca(frente);
    if (asp.extras.includes('cicatriz')) { T.raya(curva([ojoP(1, 0.1, 0.36), ojoP(1, 0.06, 0.02), ojoP(1, 0.13, -0.34)]), Math.max(1, R * 0.034), '#b5524c'); }
    if (h.herido > 0.3 && det > 18) {
      T.raya(poli([ojoP(-1, 0.04, -0.26), ojoP(-1, 0.2, -0.33)], false), Math.max(1, R * 0.024), '#a8322f');
      if (h.herido > 0.6) { T.raya(curva([boP(0.16, -0.02), boP(0.17, -0.14), boP(0.15, -0.24)]), Math.max(1, R * 0.03), '#a8322f'); T.mancha(blando([ojoP(1, 0.0, -0.3), ojoP(1, 0.16, -0.27), ojoP(1, 0.12, -0.4)]), '#8a6a5c', 0.5); }
    }
  };

  const complementos = (frente: number) => {
    const E2 = asp.extras;
    if (E2.includes('cinta')) {
      const a: P2[] = [], b: P2[] = [];
      for (let i = -8; i <= 8; i++) { const az = i * 0.2; if (hacia([Math.sin(az), 0, Math.cos(az)]) < -0.06) continue; const q = craneo(az, 0.27, 1.07), r = craneo(az, 0.1, 1.07); a.push(P(q)); b.push(P(r)); }
      if (a.length > 2) { T.pieza([poli([...a, ...b.reverse()])], asp.c3, w * 0.8, R * 0.05); }
      for (const s of [0, 1]) { const o = P([0, 0.36, -1.04]); if ((o[2] ?? 0) > -0.95) { const f = Math.sin(h.fase * 0.45 + s) * 0.16, e = P([0.3 * s - 0.15 + vie[0] * 0.5, -0.35 - s * 0.3 + vie[1] * 0.4 + f, -1.75 + vie[2] * 0.4]), m = P([0.1, 0.1 + f, -1.5]); T.pieza([curva([o, m, e, [e[0] + R * 0.1, e[1] + R * 0.12], [m[0], m[1] + R * 0.2], [o[0], o[1] + R * 0.14]], true)], asp.c3, w * 0.7, 0); } }
    }
    if (E2.includes('cuernos')) for (const s of [-1, 1]) { const a = P([s * 0.36, 0.86, 0.5]), b = P([s * 0.62, 0.8, 0.36]), t = P([s * 0.86, 1.72, 0.46]), m = P([s * 0.86, 1.22, 0.6]); if ((a[2] ?? 0) > -0.5) { const p = new Path2D(); p.moveTo(a[0], a[1]); p.quadraticCurveTo(m[0], m[1], t[0], t[1]); p.quadraticCurveTo(lerp(m[0], b[0], 0.2) + s * R * 0.12, m[1], b[0], b[1]); p.closePath(); T.pieza([p], '#e9dfc8', w * 0.8, R * 0.06); } }
    if (E2.includes('mascara') && frente > -0.2) {
      const m: P2[] = [];
      for (const v of [[-0.84, -0.22, 0.18], [-0.5, -0.3, 0.74], [0, -0.28, 1.1], [0.5, -0.3, 0.74], [0.84, -0.22, 0.18], [0.74 * qw, -0.52, 0.3], [0.36 * qw, -0.95 * ql, 0.55], [0, -1.05 * ql, 0.7], [-0.36 * qw, -0.95 * ql, 0.55], [-0.74 * qw, -0.52, 0.3]] as V3[]) m.push(P(v));
      const p = curva(m, true); T.pieza([p], asp.c2, w * 0.8, R * 0.12);
      if (R > 24 * T.esc) { T.raya(curva([P([-0.6, -0.5, 0.6]), P([0, -0.56, 1.0]), P([0.5, -0.46, 0.7])]), w * 0.6); }
    }
    if (E2.includes('gafas') && frente > 0) {
      for (const s of [-1, 1]) if (hacia([s * 0.36, 0, 0.93]) > 0.1) { const p = blando([ojoP(s, -0.27, 0.15), ojoP(s, 0.28, 0.17), ojoP(s, 0.27, -0.16), ojoP(s, 0, -0.23), ojoP(s, -0.26, -0.16)]); T.mancha(p, '#cfe3f5', 0.28); T.raya(p, w * 1.1); }
      T.raya(poli([ojoP(-1, -0.26, 0.04), ojoP(1, -0.26, 0.04)], false), w);
    }
    if (E2.includes('pendientes')) for (const s of [-1, 1]) if (hacia([s, 0, 0.2]) > 0.1) { const c = P([s * 0.92, -0.46, -0.02]); T.pieza([poli([[c[0], c[1] - R * 0.1], [c[0] + R * 0.06, c[1] + R * 0.05], [c[0], c[1] + R * 0.18], [c[0] - R * 0.06, c[1] + R * 0.05]])], asp.c3, w * 0.6, 0); }
  };
  return { atras, delante };
}

export const semillaDe = (nombre: string): number => hashString(nombre) % 100000;
