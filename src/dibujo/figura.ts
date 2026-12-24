// Cuerpo del luchador: se dibuja por piezas ordenadas en profundidad a partir del esqueleto resuelto.
import type { Aspecto } from '../nucleo/tipos';
import { type CabezaIn, type Expr, cabeza } from './cabeza';
import { ARM_DIR, BUILDS, Bn, type Build, restJoints } from './esqueleto';
import { type V3, add, clamp, cross, lerp, mix3, mul, norm, qrot, sub } from './mates';
import { type HandShape, type SolveCtx, type Solved, bodyPoint } from './pose';
import { type P2, type Trazo, type Vista, blando, casco, circulo, curva, elipse, limbo, poli, tono, tonoPiel } from './trazo';

export interface Cuerpo { ctx: SolveCtx; b: Build }
const cuerpos = new Map<string, Cuerpo>();
export function cuerpoDe(asp: Aspecto): Cuerpo {
  let c = cuerpos.get(asp.complexion);
  if (!c) { const b = BUILDS[asp.complexion]; c = { b, ctx: { rest: restJoints(b), scale: b.scale } }; cuerpos.set(asp.complexion, c); }
  return c;
}

export interface Fig {
  asp: Aspecto; semilla: number; s: Solved;
  sL: HandShape; sR: HandShape;
  expr: Expr; viento: V3; fase: number; herido: number;
  halo?: string | undefined;
  /** Brazos fantasma para ráfagas de golpes. */
  fantasmas?: Solved[] | undefined;
  brilloArma?: number;
  /** Dibuja solo el arma, de pie y de frente, con la mano en este punto. */
  soloArma?: V3;
  /** Lleva el arma en la izquierda (poses en espejo). */
  zurdo?: boolean;
}

type Manga = 'sin' | 'corta' | 'larga' | 'ancha' | 'remangada';
type Pant = 'ajustado' | 'holgado' | 'hakama';
interface Ropa {
  torso: string; manga: Manga; cManga: string; pant: Pant; cPant: string; bota: string | null;
  cinto: string | null; faldon: number; cFaldon: string; abierto: string | null; cuello: 'v' | 'alto' | 'cruzado' | 'capucha' | 'camisa' | 'redondo';
  hombreras: boolean; muneq: string | null; tela: boolean;
}
const OSC = '#2b2833';
function ropaDe(a: Aspecto): Ropa {
  const r = (o: Partial<Ropa>): Ropa => ({ torso: a.c1, manga: 'larga', cManga: a.c1, pant: 'ajustado', cPant: a.c2, bota: OSC, cinto: null, faldon: 0, cFaldon: a.c1, abierto: null, cuello: 'redondo', hombreras: false, muneq: null, tela: true, ...o });
  switch (a.atuendo) {
    case 'artes': return r({ manga: 'sin', pant: 'holgado', cinto: a.c3, cuello: 'v', muneq: a.c3 });
    case 'abrigo': return r({ abierto: a.c2, faldon: 0.78, cuello: 'alto', cinto: a.c3 });
    case 'uniforme': return r({ cuello: 'alto', cinto: a.c3 });
    case 'kimono': return r({ manga: 'ancha', pant: 'hakama', cinto: a.c3, cuello: 'cruzado', bota: a.c3 });
    case 'armadura': return r({ cManga: a.c2, hombreras: true, bota: a.c1, cinto: a.c3, faldon: 0.26, muneq: a.c1 });
    case 'tirantes': return r({ manga: 'sin', pant: 'holgado', cinto: a.c3, muneq: a.c3 });
    case 'vendas': return r({ torso: a.piel, tela: false, manga: 'sin', pant: 'holgado', cinto: a.c3, muneq: a.c1 });
    case 'sudadera': return r({ cuello: 'capucha', pant: 'holgado', bota: a.c3 });
    case 'traje': return r({ cPant: a.c1, cuello: 'camisa' });
    case 'tunica': return r({ manga: 'ancha', faldon: 0.7, cinto: a.c3, cuello: 'cruzado' });
  }
}

// Secciones del torso: hueso, altura en reposo, radios.
type Aro = [Bn, number, (b: Build) => number, (b: Build) => number, number];
const AROS: Aro[] = [
  [Bn.hips, 0.878, (b) => 0.128 * b.hip, () => 0.092, 0],
  [Bn.hips, 0.965, (b) => 0.148 * b.hip, () => 0.106, 0],
  [Bn.spine, 1.09, (b) => 0.119 * b.waist, (b) => 0.086 * (0.5 + 0.5 * b.waist), 0],
  [Bn.chest, 1.235, (b) => 0.15 * b.chest, (b) => 0.11 * b.chestD, 0],
  [Bn.chest, 1.335, (b) => Math.max(0.158 * b.chest, b.sh * 0.86), (b) => 0.108 * b.chestD, 0],
  [Bn.chest, 1.415, (b) => b.sh * 0.8, (b) => 0.07 * b.chestD, -0.012],
  [Bn.chest, 1.475, (b) => 0.062 * b.neck, (b) => 0.058 * b.neck, -0.014],
];

export function dibujarFigura(T: Trazo, V: Vista, f: Fig): void {
  const { asp, s } = f, { b, ctx } = cuerpoDe(asp), k = b.scale, R = ropaDe(asp), g = T.g;
  const J = (i: Bn): V3 => s.pos[i]!;
  const p2 = (v: V3): P2 => { const q = V.p(v); return [q.x, q.y]; };
  const prof = (v: V3): number => V.p(v).z;
  const esc = V.p(J(Bn.chest)).s * k, w = T.linea(esc);
  const color = T.modo === 'color', sombraPiel = tonoPiel(asp.piel).sombra;
  const items: { z: number; d: () => void }[] = [];
  const halo = f.halo && color && !T.silueta ? f.halo : null;
  const conHalo = (ps: Path2D[]) => { if (halo) T.contorno(ps, w + esc * 0.012, halo); };

  // ---------- torso ----------
  const aro = (i: number, u: number, ex = 1): V3 => { const [bo, y, rx, rz, dz] = AROS[i]!; return bodyPoint(ctx, s, bo, [Math.sin(u) * rx(b) * ex, y - ctx.rest[bo]![1], Math.cos(u) * rz(b) * ex + dz]); };
  const tor = (u: number, h: number, ex = 1): V3 => { const i = clamp(Math.floor(h), 0, AROS.length - 2); return mix3(aro(i, u, ex), aro(i + 1, u, ex), h - i); };
  /** Rumbo de la cámara visto desde el pecho: limita lo que se dibuja a la cara visible. */
  const loc = (bo: Bn): number => { const q = s.rot[bo]!, d = norm(sub(V.cam.ojo, J(bo))), l = qrot([-q[0], -q[1], -q[2], q[3]], d); return Math.atan2(l[0], l[2]); };
  const camU = loc(Bn.chest), camH = loc(Bn.hips);
  const vis = (u: number, c = camU): number => { let d = u - c; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return c + clamp(d, -1.5, 1.5); };
  const enT = (u: number, h: number, ex = 1.01): P2 => p2(tor(vis(u, h < 2 ? camH : camU), h, ex));
  const visible = (u: number): boolean => { let d = u - camU; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d) < 1.75; };
  const cascos = (ex = 1, a = 0, z = AROS.length - 1): Path2D[] => {
    const rs: P2[][] = []; for (let i = a; i <= z; i++) { const r: P2[] = []; for (let j = 0; j < 12; j++) r.push(p2(aro(i, (j / 12) * Math.PI * 2, ex))); rs.push(r); }
    const o: Path2D[] = []; for (let i = 0; i < rs.length - 1; i++) o.push(poli(casco([...rs[i]!, ...rs[i + 1]!]))); return o;
  };
  const ejeT: P2 = (() => { const a = p2(J(Bn.hips)), c = p2(J(Bn.neck)); return [c[0] - a[0], c[1] - a[1]]; })();
  const zT = prof(J(Bn.chest)) * 0.6 + prof(J(Bn.hips)) * 0.4;
  const inf = esc * 0.1;

  const cuello = () => {
    const a = p2(add(J(Bn.neck), qrot(s.rot[Bn.chest]!, [0, -0.03 * k, 0]))), c = p2(add(J(Bn.head), qrot(s.rot[Bn.head]!, [0, 0.05 * k, 0.005]))), r = 0.052 * b.neck * esc;
    const p = limbo(a, r * 1.12, c, r); conHalo([p]); T.contorno([p], w); T.relleno([p], asp.piel);
    T.sombra(p, sombraPiel, r * 0.8, [c[0] - a[0], c[1] - a[1]]);
  };
  

  const torso = () => {
    const hs = cascos(R.hombreras || asp.atuendo === 'sudadera' ? 1.05 : 1.01);
    conHalo(hs); T.contorno(hs, w); T.relleno(hs, R.torso);
    if (T.silueta) return;
    const st = R.tela ? tono(R.torso).sombra : sombraPiel;
    // Musculatura o ropa ceñida al cuerpo
    if (!R.tela) {
      if (visible(0)) {
        const l = Math.max(1, w * 0.8);
        for (const sg of [-1, 1]) { T.raya(curva([enT(sg * 0.12, 3.35), enT(sg * 0.62, 3.05), enT(sg * 1.05, 3.45)]), l, sombraPiel); T.raya(curva([enT(sg * 0.1, 5.2), enT(sg * 0.7, 5.15)]), l * 0.8, sombraPiel); }
        T.raya(curva([enT(0, 5), enT(0, 3.2), enT(0, 1.6)]), l, sombraPiel);
        for (const h of [2.2, 2.65]) T.raya(curva([enT(-0.4, h), enT(0, h - 0.06), enT(0.4, h)]), l * 0.8, sombraPiel);
      }
      for (let i = 0; i < 5; i++) banda(1.05 + i * 0.26, 0.3, asp.c1, w * 0.5, i % 2 ? 0.08 : -0.08);
    }
    if (R.abierto) { // prenda abierta por delante
      const p: P2[] = []; const N = 7;
      for (let i = 0; i <= N; i++) { const h = lerp(5.55, 0.9, i / N); p.push(enT(-lerp(0.42, 0.62, i / N), h)); }
      for (let i = N; i >= 0; i--) { const h = lerp(5.55, 0.9, i / N); p.push(enT(lerp(0.42, 0.62, i / N), h)); }
      if (visible(0)) { const q = poli(p); T.mancha(q, R.abierto); T.raya(q, w * 0.9); g.save(); g.clip(q); T.raya(curva([enT(0, 5.4), enT(0, 1)]), w * 0.6, tono(R.abierto).sombra); g.restore(); }
    } else if (R.cuello === 'v' && visible(0)) {
      const q = poli([enT(-0.62, 5.75), enT(-0.36, 4.6), enT(0, 3.35), enT(0.36, 4.6), enT(0.62, 5.75)]); T.mancha(q, asp.piel);
      T.raya(curva([enT(-0.72, 5.75), enT(-0.42, 4.6), enT(0.02, 3.2)]), w * 2.6, asp.c2); T.raya(curva([enT(0.72, 5.75), enT(0.42, 4.6), enT(0, 3.2)]), w * 2.6, asp.c2);
      T.raya(curva([enT(0, 3.2), enT(0.12, 2), enT(0.18, 1.2)]), w * 0.7);
    } else if (R.cuello === 'cruzado' && visible(0)) {
      const q = poli([enT(-0.55, 5.8), enT(0.05, 4.1), enT(0.55, 5.8)]); T.mancha(q, asp.piel);
      T.raya(curva([enT(-0.7, 5.8), enT(-0.1, 4.3), enT(0.62, 2.1)]), w * 3, asp.c2); T.raya(curva([enT(0.7, 5.8), enT(0.05, 4.1)]), w * 3, asp.c2);
      T.raya(curva([enT(-0.62, 5.8), enT(0.02, 4.2), enT(0.74, 2.1)]), w * 0.7);
    } else if (R.cuello === 'camisa' && visible(0)) {
      const q = poli([enT(-0.6, 5.8), enT(0, 2.6), enT(0.6, 5.8)]); T.mancha(q, '#f4f3f6'); T.raya(q, w * 0.8);
      const c = poli([enT(-0.1, 5.3), enT(0.1, 5.3), enT(0.13, 3.4), enT(0, 2.8), enT(-0.13, 3.4)]); T.mancha(c, asp.c3); T.raya(c, w * 0.6);
    } else if (asp.atuendo === 'uniforme' && visible(0)) {
      T.raya(curva([enT(0, 5.6), enT(0, 3), enT(0, 0.8)]), w * 2.4, asp.c2);
      for (const h of [4.7, 3.8, 2.9, 2]) { const c = enT(0.24, h); T.mancha(circulo(c[0], c[1], esc * 0.012), asp.c3); }
    } else if (asp.atuendo === 'tirantes') {
      for (const sg of [-1, 1]) if (visible(sg * 0.9)) { const q = blando([enT(sg * 0.95, 5.9), enT(sg * 0.85, 4.9), enT(sg * 1.2, 4.0), enT(sg * 2.0, 4.0), enT(sg * 2.0, 5.9)]); T.mancha(q, asp.piel); }
      if (visible(0)) { const q = blando([enT(-0.5, 6), enT(-0.4, 5), enT(0, 4.6), enT(0.4, 5), enT(0.5, 6)]); T.mancha(q, asp.piel); }
    } else if (asp.atuendo === 'armadura') {
      if (visible(0)) { for (const sg of [-1, 1]) T.raya(curva([enT(sg * 0.1, 3.2), enT(sg * 0.6, 3.0), enT(sg * 1.1, 3.5)]), w); T.raya(curva([enT(0, 5.2), enT(0, 3)]), w); const c = enT(0, 4.3); T.mancha(poli([[c[0], c[1] - esc * 0.04], [c[0] + esc * 0.03, c[1]], [c[0], c[1] + esc * 0.04], [c[0] - esc * 0.03, c[1]]]), asp.aura); }
      for (const h of [2.6, 2.1]) banda(h, 0.05, OSC, 0);
    }
    if (R.cuello === 'alto') { const q = poli([enT(-1.4, 5.35), enT(-0.4, 5.3), enT(0, 5.1), enT(0.4, 5.3), enT(1.4, 5.35), p2(add(tor(vis(1.4), 6, 1.75), [0, 0.05 * k, 0])), p2(add(tor(vis(0.4), 6, 1.8), [0, 0.03 * k, 0])), p2(tor(vis(0), 6, 1.6)), p2(add(tor(vis(-0.4), 6, 1.8), [0, 0.03 * k, 0])), p2(add(tor(vis(-1.4), 6, 1.75), [0, 0.05 * k, 0]))]); T.mancha(q, asp.atuendo === 'uniforme' ? asp.c2 : R.torso); T.raya(q, w * 0.9); }
    // Sombra a lo largo del tronco y bajo la cabeza
    for (const h of hs) T.sombra(h, st, inf * 0.95, ejeT);
    if (R.cinto) { banda(1.18, 0.62, R.cinto, w * 0.9); if (asp.atuendo === 'artes' || asp.atuendo === 'vendas' || asp.atuendo === 'kimono' || asp.atuendo === 'tirantes') lazo(); }
  };
  /** Franja alrededor del tronco. */
  const banda = (h: number, al: number, col: string, li: number, inc = 0) => {
    const a: P2[] = [], c: P2[] = [], cc = h < 2 ? camH : camU;
    for (let i = -6; i <= 6; i++) { const u = cc + i * 0.25; a.push(p2(tor(u, clamp(h + al / 2 + inc * (i / 6), 0, 5.9), 1.05))); c.push(p2(tor(u, clamp(h - al / 2 + inc * (i / 6), 0, 5.9), 1.05))); }
    const q = poli([...a, ...c.reverse()]); if (li) T.contorno([q], li); T.mancha(q, col); if (li) T.sombra(q, tono(col).sombra, inf * 0.8, ejeT);
  };
  const cinta3 = (o: V3, dir: V3, n: number, paso: number, an0: number, an1: number, col: string, fl: number, id: number) => {
    const l: P2[] = [], r: P2[] = []; let p = o; const v = mul(f.viento, 0.9);
    let d = norm(dir);
    for (let i = 0; i <= n; i++) {
      const t = i / n, q = V.p(p), an = lerp(an0, an1, t) * q.s;
      const on = Math.sin(f.fase * 0.42 - i * 0.85 + id * 2.1) * fl * t;
      const nd = norm(add(add(mul(d, 1), [v[0] * 0.5, v[1] * 0.5 - 0.22 * (1 - Math.min(1, Math.hypot(v[0], v[1], v[2]) * 0.6)), v[2] * 0.5]), [on, on * 0.7, on * 0.5]));
      const sd = V.dir(nd), L = Math.hypot(sd[0], sd[1]) || 1;
      l.push([q.x + (sd[1] / L) * an, q.y + (sd[0] / L) * an]); r.push([q.x - (sd[1] / L) * an, q.y - (sd[0] / L) * an]);
      p = add(p, mul(nd, paso * k)); d = nd;
    }
    const q = curva([...l, ...r.reverse()], true); T.pieza([q], col, w * 0.85, an0 * esc * 0.5);
  };
  const lazo = () => { const o = tor(0.34, 1.15, 1.08); if (visible(0.34)) for (const i of [0, 1]) cinta3(o, [i ? 0.25 : -0.1, -1, 0.1], 4, 0.085, 0.024, 0.032, R.cinto!, 0.3, i); };

  // ---------- faldón, capa y bufanda ----------
  const abajo = norm(mix3([0, -1, 0], qrot(s.rot[Bn.hips]!, [0, -1, 0]), 0.45));
  const rod = mul(add(sub(J(Bn.shinL), J(Bn.thighL)), sub(J(Bn.shinR), J(Bn.thighR))), 0.5);
  const panel = (u0: number, u1: number, largo: number, col: string, id: number, sup = 1.1) => {
    const N = 6, ar: P2[] = [], ab: P2[] = []; let z = 0;
    for (let i = 0; i <= N; i++) {
      const u = lerp(u0, u1, i / N), o = tor(u, sup, 1.07), rad = qrot(s.rot[Bn.hips]!, [Math.sin(u), 0, Math.cos(u)]);
      const pr = Math.sin(f.fase * 0.36 + u * 2.2 + id) * 0.05 * largo, vu = 0.13 + 0.07 * Math.cos(i * 2.1);
      const e = add(add(add(o, mul(abajo, largo * k)), mul(rad, (vu + pr) * k)), add(mul(f.viento, largo * 0.85), [rod[0] * 0.38 * largo, 0, rod[2] * 0.38 * largo]));
      if (e[1] < 0.03) e[1] = 0.03;
      ar.push(p2(o)); ab.push(p2(e)); z += prof(mix3(o, e, 0.6)) / (N + 1);
    }
    items.push({ z, d: () => {
      const q = new Path2D(); q.moveTo(ar[0]![0], ar[0]![1]); for (const a of ar) q.lineTo(a[0], a[1]);
      q.quadraticCurveTo((ar[N]![0] + ab[N]![0]) / 2 + (ab[N]![1] - ar[N]![1]) * 0.05, (ar[N]![1] + ab[N]![1]) / 2, ab[N]![0], ab[N]![1]);
      for (let i = N - 1; i >= 0; i--) { const a = ab[i + 1]!, c = ab[i]!; q.quadraticCurveTo((a[0] + c[0]) / 2 + (ar[i]![0] - c[0]) * 0.08, (a[1] + c[1]) / 2 + (ar[i]![1] - c[1]) * 0.08, c[0], c[1]); }
      q.quadraticCurveTo((ar[0]![0] + ab[0]![0]) / 2, (ar[0]![1] + ab[0]![1]) / 2, ar[0]![0], ar[0]![1]); q.closePath();
      conHalo([q]);
      const de = V.dir(qrot(s.rot[Bn.hips]!, [Math.sin((u0 + u1) / 2), 0, Math.cos((u0 + u1) / 2)]))[2] < -0.1;
      T.contorno([q], w); T.relleno([q], de ? tono(col).sombra : col);
      if (!de) { T.sombra(q, tono(col).sombra, inf * 0.9, [ab[3]![0] - ar[3]![0], ab[3]![1] - ar[3]![1]]); for (const i of [2, 4]) T.raya(curva([[lerp(ar[i]![0], ab[i]![0], 0.3), lerp(ar[i]![1], ab[i]![1], 0.3)], [lerp(ar[i]![0], ab[i]![0], 0.7), lerp(ar[i]![1], ab[i]![1], 0.7)], ab[i]!]), w * 0.7); }
      if (asp.atuendo === 'tunica' || asp.atuendo === 'abrigo') T.raya(curva([...ab].map((e, i) => [lerp(e[0], ar[i]![0], 0.06), lerp(e[1], ar[i]![1], 0.06)] as P2)), w * 1.8, asp.c3);
    } });
  };
  if (R.faldon > 0) {
    const D = Math.PI;
    if (asp.atuendo === 'tunica') { panel(0.12, 1.65, R.faldon, R.cFaldon, 1); panel(-1.65, -0.12, R.faldon, R.cFaldon, 2); panel(1.6, D * 2 - 1.6, R.faldon, R.cFaldon, 3); }
    else if (asp.atuendo === 'armadura') { panel(0.5, 1.7, R.faldon, R.cFaldon, 1); panel(-1.7, -0.5, R.faldon, R.cFaldon, 2); }
    else { panel(0.55, 1.75, R.faldon * 0.94, R.cFaldon, 1); panel(-1.75, -0.55, R.faldon * 0.94, R.cFaldon, 2); panel(1.7, D - 0.06, R.faldon, R.cFaldon, 3); panel(D + 0.06, D * 2 - 1.7, R.faldon, R.cFaldon, 4); }
  }
  if (asp.extras.includes('capa')) {
    const N = 8, ar: P2[] = [], ab: P2[] = [], col = asp.c3; let z = 0;
    const at = qrot(s.rot[Bn.chest]!, [0, 0, -1]);
    for (let i = 0; i <= N; i++) {
      const u = lerp(1.35, Math.PI * 2 - 1.35, i / N), o = tor(u, 5.1, 1.12), x = Math.sin(u);
      const e = add(add(add(o, mul(norm(mix3([0, -1, 0], qrot(s.rot[Bn.chest]!, [0, -1, 0]), 0.35)), 1.08 * k)), mul(at, 0.2 * k)), add(add(mul(f.viento, 1.05), qrot(s.rot[Bn.chest]!, [x * 0.2 * k, 0, 0])), mul(at, Math.sin(f.fase * 0.4 + i * 1.3) * 0.07)));
      if (e[1] < 0.03) e[1] = 0.03; ar.push(p2(o)); ab.push(p2(e)); z += prof(mix3(o, e, 0.4)) / (N + 1);
    }
    items.push({ z: z + (Math.abs(camU) < 1.6 ? 0.12 : -0.12), d: () => { const q = new Path2D(); q.moveTo(ar[0]![0], ar[0]![1]); for (const a of ar) q.lineTo(a[0], a[1]); q.lineTo(ab[N]![0], ab[N]![1]); for (let i = N - 1; i >= 0; i--) { const a = ab[i + 1]!, c = ab[i]!; q.quadraticCurveTo((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - esc * 0.02, c[0], c[1]); } q.closePath(); conHalo([q]); const den = Math.abs(camU) < 1.4; T.contorno([q], w); T.relleno([q], den ? tono(col).sombra : col); if (!den) { T.sombra(q, tono(col).sombra, inf * 1.4, ejeT); for (const i of [2, 4, 6]) T.raya(curva([[lerp(ar[i]![0], ab[i]![0], 0.25), lerp(ar[i]![1], ab[i]![1], 0.25)], ab[i]!]), w * 0.7); } } });
  }

  // ---------- piernas ----------
  const pierna = (sg: 1 | -1) => {
    const o = sg > 0 ? Bn.thighL : Bn.thighR, H = J(o), K = J(o + 1), A = J(o + 2), Tt = J(o + 3), l = b.leg;
    const h = p2(H), kn = p2(K), a = p2(A), q1 = V.p(H).s * k, q2 = V.p(K).s * k, q3 = V.p(A).s * k;
    const [m0, m1, m2, m3] = R.pant === 'hakama' ? [1.35, 2.0, 2.0, 3.1] : R.pant === 'holgado' ? [1.18, 1.45, 1.62, 1.4] : [1, 1.04, 1.02, 1.05];
    const r0 = 0.086 * l * m0!, r1 = 0.06 * l * m1!, r2 = 0.057 * l * m2!, r3 = 0.04 * l * m3!;
    const rodP: P2 = [kn[0], kn[1]];
    const muslo = limbo(h, r0 * q1, rodP, r1 * q2, R.pant === 'ajustado' ? 0.012 * q1 * l : 0.006 * q1), esp = limbo(rodP, r2 * q2, a, r3 * q3, 0.013 * q2 * l);
    // Pie
    const tal = add(A, qrot(s.rot[o + 2]!, [0, -0.028 * k, -0.045 * k])), pun = add(Tt, qrot(s.rot[o + 3]!, [0, 0.004, 0.07 * k]));
    const pie = blando(casco([...pts(p2(tal), 0.04 * q3), ...pts(p2(add(A, [0, 0.015, 0])), 0.045 * q3), ...pts(p2(Tt), 0.036 * q3), ...pts(p2(pun), 0.026 * q3)]));
    const z = prof(H) * 0.3 + prof(K) * 0.4 + prof(A) * 0.3 + 0.03;
    items.push({ z, d: () => {
      const partes = [muslo, esp];
      conHalo([pie, ...partes]);
      T.contorno([pie], w); T.relleno([pie], R.bota ?? asp.piel); T.sombra(pie, R.bota ? tono(R.bota).sombra : sombraPiel, 0.03 * q3);
      T.contorno(partes, w); T.relleno(partes, R.cPant);
      const st = tono(R.cPant).sombra;
      T.sombra(muslo, st, r0 * q1 * 0.75, [kn[0] - h[0], kn[1] - h[1]]); T.sombra(esp, st, r2 * q2 * 0.75, [a[0] - kn[0], a[1] - kn[1]]);
      if (R.pant !== 'ajustado' && esc > 60 * T.esc) { const n = nor(h, kn), m = nor(kn, a); T.raya(curva([[kn[0] + n[0] * r1 * q2 * 0.7, kn[1] + n[1] * r1 * q2 * 0.7], [kn[0] + (h[0] - kn[0]) * 0.18, kn[1] + (h[1] - kn[1]) * 0.18]]), w * 0.7); T.raya(curva([[a[0] - m[0] * r3 * q3 * 0.6, a[1] - m[1] * r3 * q3 * 0.6], [lerp(a[0], kn[0], 0.35), lerp(a[1], kn[1], 0.35)]]), w * 0.7); }
      if (R.bota && R.pant !== 'hakama') {
        const t = asp.atuendo === 'sudadera' || asp.atuendo === 'traje' ? 0.86 : R.pant === 'holgado' ? 0.66 : 0.42, c: P2 = [lerp(kn[0], a[0], t), lerp(kn[1], a[1], t)], qc = lerp(q2, q3, t);
        const bt = limbo(c, 0.056 * l * qc, a, 0.046 * l * q3); T.contorno([bt], w); T.relleno([bt, pie], R.bota); T.sombra(bt, tono(R.bota).sombra, 0.04 * qc, [a[0] - c[0], a[1] - c[1]]);
        if (asp.atuendo === 'armadura') T.pieza([circulo(kn[0], kn[1], 0.062 * l * q2)], asp.c1, w * 0.9, 0.03 * q2);
      }
    } });
  };
  pierna(1); pierna(-1);

  // ---------- brazos ----------
  const brazo = (sg: 1 | -1, S = s, fant = 0) => {
    const o = sg > 0 ? Bn.armL : Bn.armR, H = S.pos[o]!, E = S.pos[o + 1]!, W = S.pos[o + 2]!, a = b.arm, qh = S.rot[o + 2]!;
    const h = p2(H), e = p2(E), m = p2(W), q1 = V.p(H).s * k, q2 = V.p(E).s * k, q3 = V.p(W).s * k, larga = R.manga === 'larga';
    const gr = larga ? 1.16 : 1, up = limbo(h, 0.058 * a * q1 * gr, e, 0.045 * a * q2 * gr, 0.012 * a * q1), fo = limbo(e, 0.046 * a * q2 * gr, m, 0.032 * (0.5 + 0.5 * a) * q3 * (larga ? 1.35 : 1), 0.009 * a * q2);
    const eU: P2 = [e[0] - h[0], e[1] - h[1]], eF: P2 = [m[0] - e[0], m[1] - e[1]];
    const aim = qrot(qh, [ARM_DIR[0] * sg, ARM_DIR[1], 0]), th = qrot(qh, [0, 0, 1]), forma = sg > 0 ? f.sL : f.sR;
    const z = prof(H) * 0.18 + prof(E) * 0.32 + prof(W) * 0.5 - (fant ? -0.05 : 0.02);
    const armado = !fant && ((asp.arma !== 'ninguna' && (sg === (f.zurdo ? 1 : -1) || asp.arma === 'dagas')) && (forma === 'puno' || forma === 'agarre'));
    if (armado) arma(W, aim, th, q3, z);
    items.push({ z, d: () => {
      if (fant) g.globalAlpha = 0.5;
      const cU = larga || R.manga === 'ancha' ? R.cManga : asp.piel, cF = larga ? R.cManga : asp.piel, sU = cU === asp.piel ? sombraPiel : tono(cU).sombra, sF = cF === asp.piel ? sombraPiel : tono(cF).sombra;
      conHalo([up, fo]);
      T.contorno([up, fo], w); T.relleno([up], cU); T.relleno([fo], cF);
      T.sombra(up, sU, 0.045 * a * q1, eU); T.sombra(fo, sF, 0.038 * a * q2, eF);
      if (!larga && R.manga === 'sin' && a > 1 && esc > 70 * T.esc) T.raya(curva([[lerp(h[0], e[0], 0.36) + eU[1] * 0.02, lerp(h[1], e[1], 0.36) - eU[0] * 0.02], [lerp(h[0], e[0], 0.62), lerp(h[1], e[1], 0.62)]]), w * 0.7, sombraPiel);
      if (R.manga === 'corta' || R.manga === 'remangada') { const c: P2 = [lerp(h[0], e[0], 0.62), lerp(h[1], e[1], 0.62)]; const p = limbo(h, 0.068 * a * q1, c, 0.066 * a * q2); T.pieza([p], R.cManga, w, 0.05 * q1); }
      if (R.manga === 'ancha') {
        const c = p2(mix3(H, E, 0.3)), pu = p2(mix3(E, W, 0.82)), ca = p2(add(mix3(E, W, 0.86), add([0, -0.2 * k, 0], mul(f.viento, 0.16)))), cb = p2(add(mix3(E, W, 0.2), add([0, -0.14 * k, 0], mul(f.viento, 0.1)))), n = nor(e, m), u = n[1] < 0 ? 1 : -1;
        const p = blando([[c[0] + n[0] * u * 0.05 * q1, c[1] + n[1] * u * 0.05 * q1], [e[0] + n[0] * u * 0.062 * q2, e[1] + n[1] * u * 0.062 * q2], [pu[0] + n[0] * u * 0.06 * q3, pu[1] + n[1] * u * 0.06 * q3], [pu[0] + eF[0] * 0.05, pu[1] + eF[1] * 0.05], ca, cb, [h[0], h[1] + 0.05 * q1]]);
        T.pieza([p], R.cManga, w, 0.06 * q2); T.raya(curva([[pu[0] + n[0] * u * 0.04 * q3, pu[1] + n[1] * u * 0.04 * q3], ca]), w * 2, asp.c2);
      }
      if (R.muneq) { const c: P2 = [lerp(e[0], m[0], asp.atuendo === 'vendas' ? 0.35 : 0.62), lerp(e[1], m[1], asp.atuendo === 'vendas' ? 0.35 : 0.62)], p = limbo(c, 0.041 * a * q2, m, 0.037 * (0.5 + 0.5 * a) * q3); T.contorno([p], w * 0.8); T.relleno([p], R.muneq); T.sombra(p, tono(R.muneq).sombra, 0.03 * q3, eF); }
      if (asp.extras.includes('vendas')) { const p = limbo([lerp(e[0], m[0], 0.2), lerp(e[1], m[1], 0.2)], 0.044 * a * q2, m, 0.036 * (0.5 + 0.5 * a) * q3); T.contorno([p], w * 0.7); T.relleno([p], '#efe9dc'); g.save(); g.clip(p); const n = nor(e, m); for (let i = 1; i < 6; i++) { const t = 0.2 + i * 0.14, x = lerp(e[0], m[0], t), y = lerp(e[1], m[1], t); T.raya(poli([[x + n[0] * q3 * 0.07, y + n[1] * q3 * 0.07], [x - n[0] * q3 * 0.07 + eF[0] * 0.08, y - n[1] * q3 * 0.07 + eF[1] * 0.08]], false), w * 0.6); } g.restore(); }
      if (R.hombreras) { const n = p2(add(H, qrot(s.rot[Bn.chest]!, [0.035 * sg * k, 0.03 * k, 0]))); T.pieza([elipse(n[0], n[1], 0.108 * q1 * (0.7 + 0.3 * a), 0.082 * q1 * (0.7 + 0.3 * a), Math.atan2(eU[1], eU[0]) + Math.PI / 2)], asp.c1, w, 0.045 * q1); T.raya(elipse(n[0], n[1], 0.07 * q1, 0.05 * q1, Math.atan2(eU[1], eU[0]) + Math.PI / 2), w * 0.8, asp.c3); }
      mano(W, aim, th, forma, q3, sg);
      g.globalAlpha = 1;
    } });
  };
  const mano = (W: V3, aim: V3, th: V3, fo: HandShape, q: number, sg: number) => {
    const M = b.hand * k, nr = cross(aim, th), at = (x: number, y: number, z: number): V3 => add(add(add(W, mul(aim, x * M)), mul(th, y * M)), mul(nr, z * M * sg)), P = (x: number, y: number, z: number): P2 => p2(at(x, y, z));
    const sp = sombraPiel, det = q * b.hand > 90 * T.esc, r = 0.0105 * M * q / k;
    if (fo === 'puno' || fo === 'agarre' || fo === 'dedo') {
      const pu = blando(casco([...pts(P(0.03, 0.02, 0), 0.03 * q), ...pts(P(0.03, -0.02, 0), 0.03 * q), ...pts(P(0.085, 0.026, 0.004), 0.024 * q), ...pts(P(0.085, -0.026, 0.004), 0.024 * q)]));
      const ps = [pu]; if (fo === 'dedo') { const a = P(0.08, 0.026, 0), c = P(0.165, 0.03, 0); ps.push(limbo(a, r * 1.2, c, r)); }
      T.contorno(ps, w); T.relleno(ps, asp.piel); T.sombra(pu, sp, 0.024 * q);
      if (det) { g.save(); g.clip(pu); for (const y of [-0.014, 0.004, 0.02]) T.raya(poli([P(0.108, y, 0.012), P(0.074, y, 0.034)], false), w * 0.6); T.raya(curva([P(0.05, 0.05, 0.02), P(0.085, 0.036, 0.034), P(0.09, 0.0, 0.036)]), w * 0.8); g.restore(); }
      return;
    }
    const ab = fo === 'palma' ? 0.35 : 1, cu = fo === 'garra' ? 0.032 : 0;
    const dedos: Path2D[] = [];
    for (let i = 0; i < 4; i++) { const y = (i - 1.5) * -0.021, sx = (i - 1.5) * -0.019 * ab, l = [0.076, 0.086, 0.08, 0.062][i]!; const a = P(0.082, y, 0), c = P(0.082 + l * 0.55, y + sx * 0.6, cu * 0.4), d = P(0.082 + l * (fo === 'garra' ? 0.8 : 1), y + sx * 1.3, cu * 1.5); dedos.push(limbo(a, r * 1.15, c, r * 1.02), limbo(c, r * 1.02, d, r * 0.8)); }
    const pg = P(0.035, 0.03, 0.006), pm = P(0.066, 0.066, 0.014), pf = P(0.1, 0.075 - 0.02 * (1 - ab), 0.016); dedos.push(limbo(pg, r * 1.35, pm, r * 1.2), limbo(pm, r * 1.2, pf, r * 0.9));
    const pal = blando(casco([...pts(P(0.012, 0.018, 0), 0.02 * q), ...pts(P(0.012, -0.018, 0), 0.02 * q), ...pts(P(0.085, 0.034, 0), 0.012 * q), ...pts(P(0.085, -0.034, 0), 0.012 * q)]));
    T.contorno([...dedos, pal], w * 0.9); T.relleno([...dedos, pal], asp.piel); T.sombra(pal, sp, 0.018 * q);
  };
  const arma = (W: V3, aim: V3, th: V3, q: number, z: number) => {
    const c = add(W, mul(aim, 0.052 * k * b.hand)), P = (t: number, l = 0): P2 => p2(add(add(c, mul(th, t)), mul(aim, l))), acero = '#dbe4ee', ma = '#4a3a3f';
    const med = add(c, mul(th, 0.45)), zz = Math.max(z + 0.012, lerp(z, prof(med), 0.6));
    items.push({ z: asp.arma === 'dagas' ? z + 0.01 : zz, d: () => {
      const lw = 0.018 * q, br = f.brilloArma ?? 0;
      const hoja = (ps: P2[], filo: P2[]) => { const p = poli(ps); if (br > 0 && color && !T.silueta) { g.save(); g.shadowColor = asp.aura; g.shadowBlur = 24 * br * T.esc; T.contorno([p], w * 1.6, asp.aura); g.restore(); } conHalo([p]); T.pieza([p], br > 0.5 ? '#ffffff' : acero, w * 0.9, 0); T.mancha(poli(filo), tono(acero).sombra, 0.8); };
      const palo = (a: number, d: number, col: string, r = lw) => { const p = limbo(P(a), r, P(d), r * 0.92); conHalo([p]); T.pieza([p], col, w * 0.8, r * 0.7); };
      switch (asp.arma) {
        case 'katana': palo(-0.15, 0.1, ma, lw * 0.9); hoja([P(0.12, 0.018), P(0.5, 0.034), P(0.86, 0.01), P(0.97, -0.05), P(0.84, -0.024), P(0.5, -0.004), P(0.12, -0.018)], [P(0.12, -0.018), P(0.5, -0.004), P(0.84, -0.024), P(0.5, 0.01), P(0.12, 0.0)]); T.pieza([limbo(P(0.11, 0.045), lw * 0.6, P(0.11, -0.045), lw * 0.6)], asp.c3, w * 0.8, 0); break;
        case 'espadon': palo(-0.2, 0.16, ma); hoja([P(0.17, 0.085), P(1.2, 0.085), P(1.46, -0.05), P(1.2, -0.085), P(0.17, -0.085)], [P(0.17, -0.085), P(1.2, -0.085), P(1.2, -0.02), P(0.17, -0.02)]); T.pieza([limbo(P(0.16, 0.13), lw, P(0.16, -0.13), lw)], asp.c3, w * 0.9, lw * 0.5); break;
        case 'lanza': palo(-0.85, 1.02, ma, lw * 0.75); hoja([P(1.0, 0.03), P(1.12, 0.062), P(1.42, 0), P(1.12, -0.062), P(1.0, -0.03)], [P(1.0, -0.03), P(1.12, -0.062), P(1.42, 0), P(1.05, 0)]); cinta3(add(c, mul(th, 1.0)), mul(aim, 0.6), 4, 0.08, 0.018, 0.022, asp.c3, 0.35, 5); break;
        case 'baston': palo(-0.85, 0.9, ma, lw * 0.95); for (const [a, d] of [[-0.86, -0.7], [0.75, 0.91]] as const) palo(a, d, asp.c3, lw * 1.2); break;
        case 'guadana': { palo(-0.8, 1.02, ma, lw * 0.8); hoja([P(1.02, -0.03), P(1.14, 0.12), P(1.1, 0.42), P(0.92, 0.72), P(1.0, 0.4), P(1.0, 0.16), P(0.94, 0.0)], [P(0.94, 0.0), P(1.0, 0.16), P(1.0, 0.4), P(0.92, 0.72), P(1.04, 0.4), P(1.05, 0.14)]); break; }
        case 'martillo': palo(-0.4, 0.82, ma); { const p = poli([P(0.72, 0.23), P(0.98, 0.23), P(0.98, -0.23), P(0.72, -0.23)]); conHalo([p]); T.pieza([p], '#8b93a3', w, 0.06 * q); T.raya(poli([P(0.72, 0.15), P(0.98, 0.15)], false), w); T.raya(poli([P(0.72, -0.15), P(0.98, -0.15)], false), w); } break;
        case 'dagas': palo(-0.05, 0.07, ma, lw * 0.8); hoja([P(0.08, 0.02), P(0.26, 0.026), P(0.4, 0), P(0.08, -0.02)], [P(0.08, -0.02), P(0.4, 0), P(0.08, 0)]); break;
        default: break;
      }
    } });
  };
  if (f.soloArma) { items.length = 0; arma(f.soloArma, [1, 0, 0], [0, 1, 0], V.p(f.soloArma).s, 0); for (const it of items) it.d(); return; }
  if (f.fantasmas) for (const q of f.fantasmas) { brazo(1, q, 1); brazo(-1, q, 1); }
  brazo(1); brazo(-1);

  // ---------- cabeza y montaje ----------
  const cH = add(J(Bn.head), qrot(s.rot[Bn.head]!, [0, 0.112 * k * b.head, 0.018 * k])), ph = V.p(cH);
  const en: CabezaIn = { x: ph.x, y: ph.y, r: 0.127 * b.head * k * ph.s, q: s.rot[Bn.head]!, asp, semilla: f.semilla, expr: f.expr, viento: mul(f.viento, 5.2), fase: f.fase, herido: f.herido, brillo: 0, halo: halo ?? undefined };
  const cab = cabeza(T, V, en);
  const zH = Math.min(ph.z, zT);
  items.push({ z: zT + 0.16, d: cab.atras });
  items.push({ z: zT + 0.004, d: cuello });
  items.push({ z: zT, d: () => { torso(); if (asp.extras.includes('bufanda')) bufanda(); if (R.cuello === 'capucha') capucha(); } });
  items.push({ z: zH - 0.055, d: cab.delante });
  const capucha = () => { const a = p2(tor(vis(1.5), 5.6, 1.5)), c = p2(tor(vis(-1.5), 5.6, 1.5)), d = p2(add(tor(Math.PI, 5.7, 1.8), [0, 0.03, 0])), e = p2(tor(vis(0), 5.3, 1.5)); T.pieza([curva([a, d, c, e], true)], asp.c1, w, inf * 0.4); };
  const bufanda = () => {
    const c = p2(tor(0, 6, 0)), r = 0.105 * k * (0.7 + 0.3 * b.neck) * ph.s;
    T.pieza([blando([[c[0] - r * 1.15, c[1] - r * 0.5], [c[0], c[1] - r * 0.72], [c[0] + r * 1.15, c[1] - r * 0.5], [c[0] + r * 1.1, c[1] + r * 0.42], [c[0], c[1] + r * 0.72], [c[0] - r * 1.1, c[1] + r * 0.42]])], asp.c3, w, r * 0.3);
    T.raya(curva([[c[0] - r * 0.8, c[1] - r * 0.1], [c[0], c[1] + r * 0.16], [c[0] + r * 0.8, c[1] - r * 0.1]]), w * 0.7);
  };
  if (asp.extras.includes('bufanda')) { const o = tor(Math.PI - 0.4, 5.9, 1.5), at = qrot(s.rot[Bn.chest]!, [0, 0.05, -1]); items.push({ z: Math.abs(camU) < 1.5 ? zT + 0.14 : zT - 0.1, d: () => { for (const i of [0, 1]) cinta3(o, add(at, [i * 0.2 - 0.1, -0.1, 0]), 7, 0.135, 0.05, 0.062, asp.c3, 0.42, i); } }); }

  items.sort((a, c) => c.z - a.z);
  for (const it of items) it.d();
}

const pts = (c: P2, r: number): P2[] => { const o: P2[] = []; for (let i = 0; i < 8; i++) o.push([c[0] + Math.cos(i * 0.7854) * r, c[1] + Math.sin(i * 0.7854) * r]); return o; };
const nor = (a: P2, b: P2): P2 => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; };
