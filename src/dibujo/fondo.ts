// Escenarios. Las capas lejanas se calculan por rumbo y distancia, así que al mover
// la cámara hay paralaje de verdad; el suelo y los objetos están en metros.
import type { Hora, TipoFondo } from '../nucleo/tipos';
import { type RGB, type V3, TAU, clamp, hex, lerp, noise1, rnd, rnds, toHex } from './mates';
import { type P2, type Trazo, type Vista, casco, circulo, curva, elipse, limbo, poli } from './trazo';

export interface Luz { cielo: [string, string, string]; bruma: string; astro: string; nube: string; nubeS: string; amb: RGB; dir: P2; noche: boolean }
export const LUCES: Record<Hora, Luz> = {
  amanecer: { cielo: ['#6fa4d2', '#f0bfa8', '#ffe8c6'], bruma: '#eec4b0', astro: '#fff6dc', nube: '#fff0e4', nubeS: '#dda09a', amb: [1, 0.93, 0.88], dir: [-0.86, -0.5], noche: false },
  dia: { cielo: ['#2b78c9', '#74b8ea', '#d9f1fb'], bruma: '#b6daf0', astro: '#ffffff', nube: '#ffffff', nubeS: '#a9c8e4', amb: [1, 1, 1], dir: [-0.45, -0.9], noche: false },
  atardecer: { cielo: ['#474a86', '#dd6f5c', '#ffc873'], bruma: '#dd8466', astro: '#fff3c4', nube: '#ffa777', nubeS: '#914f78', amb: [1, 0.84, 0.74], dir: [-0.8, -0.6], noche: false },
  noche: { cielo: ['#0f1736', '#263467', '#4d62a0'], bruma: '#384b84', astro: '#f3f6ff', nube: '#51659f', nubeS: '#2b3868', amb: [0.62, 0.7, 0.98], dir: [0.4, -0.92], noche: true },
  tormenta: { cielo: ['#262c34', '#4f5a64', '#93a0a5'], bruma: '#7c888f', astro: '#c9d3d8', nube: '#66717a', nubeS: '#3a424b', amb: [0.78, 0.84, 0.92], dir: [-0.2, -0.98], noche: false },
};
const tintes = new Map<string, string>();
/** Baña un color con la luz de la hora. */
export function tinte(c: string, L: Luz): string {
  const k = c + L.bruma; let t = tintes.get(k);
  if (!t) { const h = hex(c); t = toHex([h[0] * L.amb[0], h[1] * L.amb[1], h[2] * L.amb[2]]); if (tintes.size > 900) tintes.clear(); tintes.set(k, t); }
  return t;
}
export function mezcla(a: string, b: string, t: number): string {
  const k = `${a}${b}${Math.round(t * 50)}`; let m = tintes.get(k);
  if (!m) { const x = hex(a), y = hex(b), u = Math.round(t * 50) / 50; m = toHex([lerp(x[0], y[0], u), lerp(x[1], y[1], u), lerp(x[2], y[2], u)]); tintes.set(k, m); }
  return m;
}

export interface Lugar { tipo: TipoFondo; hora: Hora; semilla: number }

/** ¿El lugar tiene suelo? En el cielo los luchadores flotan. */
export const conSuelo = (t: TipoFondo): boolean => t !== 'cielo';
export const colorPolvo: Record<TipoFondo, string> = { cantera: '#c9b9a6', ciudad: '#bdb6b0', bosque: '#b9a98a', desierto: '#e2bf86', templo: '#c9c2b4', cielo: '#ffffff', mar: '#dff3fa', nieve: '#f4f9ff', volcan: '#8d7a78', estadio: '#d3c3a4', ruinas: '#c5bca2', pradera: '#c3b98e' };
export const colorRoca: Record<TipoFondo, string> = { cantera: '#8d8078', ciudad: '#87898f', bosque: '#75695a', desierto: '#b9875a', templo: '#8f8c88', cielo: '#8b8590', mar: '#5f6b78', nieve: '#a9bccf', volcan: '#3b3236', estadio: '#a8987c', ruinas: '#9b937e', pradera: '#857a66' };
const esAgua = (t: TipoFondo): boolean => t === 'mar' || t === 'cantera';
export const salpica = esAgua;

export function dibujarFondo(T: Trazo, V: Vista, lugar: Lugar, fase: number): void {
  const L = LUCES[lugar.hora], g = T.g, { W, H } = V, sm = lugar.semilla, ojo = V.cam.ojo;
  const lap = T.modo === 'lapiz', hz = clamp(V.horizonte, -H * 3, H * 4), px = T.esc;
  const tin = (c: string) => tinte(c, L), leja = (c: string, k: number) => mezcla(tin(c), L.bruma, k);

  // ---------- cielo ----------
  if (hz > 0 || lugar.tipo === 'cielo') {
    const alto = Math.max(H * 0.85, 10), gr = g.createLinearGradient(0, hz - alto, 0, hz);
    gr.addColorStop(0, L.cielo[0]); gr.addColorStop(0.62, L.cielo[1]); gr.addColorStop(1, L.cielo[2]);
    if (lap) { g.fillStyle = '#fbfbf8'; g.fillRect(-W, -H, W * 3, H * 3); g.globalAlpha = 0.22; }
    g.fillStyle = gr; g.fillRect(-W, -H, W * 3, H * 3); g.globalAlpha = 1;
    if (L.noche && !lap) for (let i = 0; i < 70; i++) { const p = V.rumbo((i / 70) * TAU); if (!p.ve) continue; const y = hz - (0.12 + rnd(i, sm) * 1.4) * V.F, r = (0.7 + rnd(i, 3) * 1.3) * px; g.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(fase * 0.05 + i)); g.fillStyle = '#ffffff'; g.fillRect(p.x, y, r, r); }
    g.globalAlpha = 1;
    if (lugar.hora !== 'tormenta') {
      const p = V.rumbo(Math.PI + (lugar.hora === 'dia' ? 0.62 : -0.34)), el = lugar.hora === 'dia' ? 0.62 : lugar.hora === 'noche' ? 0.5 : 0.1, y = hz - el * V.F, r = (L.noche ? 0.05 : 0.066) * V.F;
      if (p.ve) {
        if (!lap) for (const [k, a] of [[3.4, 0.14], [2.1, 0.2], [1.45, 0.3]] as const) { g.globalAlpha = a; g.fillStyle = L.astro; g.fill(circulo(p.x, y, r * k)); }
        g.globalAlpha = 1; T.mancha(circulo(p.x, y, r), lap ? '#dfe4f2' : L.astro);
        if (L.noche) { T.mancha(circulo(p.x - r * 0.3, y - r * 0.2, r * 0.2), '#d3daf0'); T.mancha(circulo(p.x + r * 0.35, y + r * 0.3, r * 0.14), '#d3daf0'); }
      }
    }
    const n = lugar.tipo === 'pradera' || lugar.tipo === 'cielo' ? 11 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd(i, sm, 1) * 0.5 + fase * 0.00045 * (1 + rnd(i, 2)), e = 0.07 + rnd(i, sm, 2) * 0.34 + (i % 3) * 0.07;
      nube(T, V, a, e, (0.22 + rnd(i, sm, 4) * 0.3) * (lugar.tipo === 'pradera' ? 1.5 : 1), sm + i * 7, L, hz);
    }
  }

  // ---------- capas ----------
  /** Perfil del horizonte a cierta distancia; la altura depende del rumbo visto desde el centro. */
  const perfil = (dist: number, alto: (a: number) => number, n = 84): { a: P2[]; b: P2[] } => {
    const a: P2[] = [], b: P2[] = [];
    if (Math.abs(V.f[1]) > 0.92) return { a, b };
    for (let i = -3; i <= n + 3; i++) {
      const k = ((i / n) * W - W / 2) / V.F, dx = V.f[0] + V.r[0] * k, dz = V.f[2] + V.r[2] * k, l = Math.hypot(dx, dz) || 1;
      const X = ojo[0] + (dx / l) * dist, Z = ojo[2] + (dz / l) * dist, an = Math.atan2(X, -Z), h = alto(an); // 0 = fondo del plano; la costura queda detrás de la cámara
      const p = V.p([X, h, Z]), q = V.p([X, 0, Z]); a.push([p.x, p.y]); b.push([q.x, q.y]);
    }
    return { a, b };
  };
  const capa = (dist: number, alto: (a: number) => number, color: string, o: { linea?: number; base?: number; n?: number } = {}): P2[] => {
    const { a, b } = perfil(dist, alto, o.n); if (!a.length) return a;
    const y = o.base ?? 0; T.relleno([poli([...a, ...b.map(([x, z]): P2 => [x, z + 4 + y]).reverse()])], color);
    if (o.linea || lap) T.raya(poli(a, false), (o.linea ?? 1.2) * px, lap ? T.tinta : mezcla(color, T.tinta, 0.5));
    return a;
  };
  const nz = (a: number, f: number, s = 0) => noise1((a + Math.PI) * f, sm + s);

  // ---------- suelo ----------
  const delante = (p: V3) => (p[0] - ojo[0]) * V.f[0] + (p[1] - ojo[1]) * V.f[1] + (p[2] - ojo[2]) * V.f[2];
  const seg = (a: V3, b: V3): [P2, P2] | null => {
    const za = delante(a), zb = delante(b), m = 0.35; if (za < m && zb < m) return null;
    const cor = (p: V3, q: V3, zp: number, zq: number): V3 => { const t = (m - zp) / (zq - zp); return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)]; };
    const x = V.p(za < m ? cor(a, b, za, zb) : a), y = V.p(zb < m ? cor(b, a, zb, za) : b); return [[x.x, x.y], [y.x, y.y]];
  };
  const suelo = (color: string, lejos: string) => {
    const y = clamp(hz, -10, H * 2); if (y > H + 4) return;
    const gr = g.createLinearGradient(0, y, 0, y + H * 0.62); gr.addColorStop(0, lejos); gr.addColorStop(0.35, mezcla(lejos, color, 0.7)); gr.addColorStop(1, color);
    if (lap) { g.fillStyle = '#fbfbf8'; g.fillRect(-W, y, W * 3, H * 3); g.globalAlpha = 0.16; }
    g.fillStyle = gr; g.fillRect(-W, y - 0.5, W * 3, H * 3); g.globalAlpha = 1;
  };
  const charco = (x: number, z: number, rx: number, rz: number, color: string, al = 1) => {
    const c: V3 = [x, 0, z]; if (delante(c) < 0.8) return; const p = V.p(c), inc = clamp(Math.abs(ojo[1]) / Math.max(0.6, Math.hypot(x - ojo[0], ojo[1], z - ojo[2])), 0.02, 1);
    T.mancha(elipse(p.x, p.y, rx * p.s, Math.max(0.6 * px, rz * p.s * inc)), color, al);
  };
  const manchas = (n: number, r: number, color: string, al = 1, ap = 6) => { for (let i = 0; i < n; i++) { const a = rnd(i, sm, 21) * TAU, d = Math.sqrt(rnd(i, sm, 22)) * r; charco(Math.cos(a) * d, Math.sin(a) * d, 0.3 + rnd(i, 23) * 1.4, (0.3 + rnd(i, 23) * 1.4) * (ap / 10), color, al); } };
  const losas = (paso: number, lim: number, color: string, w = 1.4) => { for (let i = -lim; i <= lim; i += paso) for (const s of [seg([i, 0, -lim], [i, 0, lim]), seg([-lim, 0, i], [lim, 0, i])]) if (s) T.raya(poli(s, false), w * px, color); };
  const grietas = (n: number, color: string, w: number, brillo?: string) => {
    for (let i = 0; i < n; i++) {
      let x = rnds(i, sm, 31) * 11, z = rnds(i, sm, 32) * 9, a = rnd(i, sm, 33) * TAU;
      for (let j = 0; j < 5; j++) { a += rnds(i, j, 34) * 0.9; const X = x + Math.cos(a) * (0.5 + rnd(i, j, 35)), Z = z + Math.sin(a) * (0.5 + rnd(i, j, 35)), s = seg([x, 0, z], [X, 0, Z]); if (s) { const an = clamp(V.p([x, 0, z]).s * 0.03 * w, 0.8 * px, 9 * px) * (1 - j / 6); if (brillo && !lap) T.raya(poli(s, false), an * 2.6, brillo); T.raya(poli(s, false), an, color); } x = X; z = Z; }
    }
  };

  // ---------- objetos ----------
  const cosas: { z: number; d: () => void }[] = [];
  const cosa = (x: number, z: number, d: (x: number, y: number, s: number, bruma: number) => void, y0 = 0) => { const v: V3 = [x, y0, z], q = delante(v); if (q < 1.6) return; const p = V.p(v); if (p.x < -W || p.x > W * 2) return; cosas.push({ z: q, d: () => d(p.x, p.y, p.s, clamp((q - 9) / 60, 0, 0.72)) }); };
  const wl = (s: number) => clamp(s * 0.012, 0.9 * px, 5 * px);
  const roca = (x: number, z: number, r: number, id: number, color: string) => cosa(x, z, (X, Y, s, b) => {
    const n = 8, ps: P2[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = r * s * (0.72 + rnd(id, i, sm) * 0.5); ps.push([X + Math.cos(a) * k, Y - Math.max(-0.06, Math.sin(a) * 0.8 + 0.28) * k]); }
    const c = casco(ps), col = leja(color, b), p = poli(c); T.contorno([p], wl(s)); T.relleno([p], col); T.sombra(p, mezcla(col, tin('#3a3550'), 0.42), r * s * 0.5);
    const t = c.reduce((m, q) => (q[1] < m[1] ? q : m)); T.raya(poli([t, [X + r * s * 0.12, Y - r * s * 0.3], [X + r * s * 0.3, Y - r * s * 0.05]], false), wl(s) * 0.7, mezcla(col, T.tinta, 0.5));
  });
  const rocas = (n: number, color: string, dmin = 5, dmax = 16, r = 0.7) => { for (let i = 0; i < n; i++) { const a = rnd(i, sm, 41) * TAU, d = lerp(dmin, dmax, rnd(i, sm, 42)); roca(Math.cos(a) * d * 1.3, -Math.abs(Math.sin(a) * d) - 1.6, r * (0.4 + rnd(i, sm, 43)), i + 50, color); } };
  const hierba = (n: number, color: string, h: number, dmax = 13) => { for (let i = 0; i < n; i++) { const x = rnds(i, sm, 45) * dmax * 1.2, z = -rnd(i, sm, 46) * dmax + 1.2; cosa(x, z, (X, Y, s, b) => { const m = Math.sin(fase * 0.16 + x * 1.3 + z) * 0.1 * h * s, c = leja(color, b); for (let j = -2; j <= 2; j++) { const k = h * s * (0.6 + rnd(i, j + 3) * 0.6); T.mancha(poli([[X + j * 0.035 * s - 0.016 * s, Y], [X + j * 0.075 * s + m, Y - k], [X + j * 0.035 * s + 0.018 * s, Y]]), j % 2 ? c : mezcla(c, tin('#20303a'), 0.22)); } }); } };
  /** Bloque recto con cara frontal y lateral. */
  const caja = (x: number, z: number, w: number, h: number, d: number, color: string, extra?: (f: P2[], s: number, b: number) => void, y0 = 0) => {
    const f: V3[] = [[x - w / 2, y0, z], [x + w / 2, y0, z], [x + w / 2, y0 + h, z], [x - w / 2, y0 + h, z]], de = x > ojo[0] ? -1 : 1;
    const l: V3[] = [[x + (de * w) / 2, y0, z], [x + (de * w) / 2, y0, z - d], [x + (de * w) / 2, y0 + h, z - d], [x + (de * w) / 2, y0 + h, z]];
    if ([...f, ...l].some((p) => delante(p) < 0.7)) return;
    const c = V.p([x, y0, z]), P = (q: V3): P2 => { const o = V.p(q); return [o.x, o.y]; }, F = f.map(P), Q = l.map(P);
    if (F.every((p) => p[0] < -W * 0.1) || F.every((p) => p[0] > W * 1.1)) return;
    cosas.push({ z: c.z, d: () => { const b = clamp((c.z - 9) / 60, 0, 0.72), k = leja(color, b), s = mezcla(k, tin('#2e2c48'), 0.42); const pf = poli(F), pl = poli(Q); T.contorno([pf, pl], wl(c.s)); T.relleno([pl], s); T.relleno([pf], k); extra?.(F, c.s, b); } });
  };
  const enF = (F: P2[], u: number, v: number): P2 => { const ab = [lerp(F[0]![0], F[1]![0], u), lerp(F[0]![1], F[1]![1], u)], ar = [lerp(F[3]![0], F[2]![0], u), lerp(F[3]![1], F[2]![1], u)]; return [lerp(ab[0]!, ar[0]!, v), lerp(ab[1]!, ar[1]!, v)]; };
  const columna = (x: number, z: number, h: number, r: number, color: string, rota: boolean, id: number) => cosa(x, z, (X, Y, s, b) => {
    const k = leja(color, b), w = r * s, t = Y - h * s, ps: P2[] = rota ? [[X - w, Y], [X - w, t + w * 0.7], [X - w * 0.4, t], [X, t + w * 0.8], [X + w * 0.5, t + w * 0.2], [X + w, t + w * 1.2], [X + w, Y]] : [[X - w, Y], [X - w * 0.9, t], [X + w * 0.9, t], [X + w, Y]];
    const p = poli(ps), ba = poli([[X - w * 1.35, Y + w * 0.2], [X - w * 1.35, Y - w * 0.4], [X + w * 1.35, Y - w * 0.4], [X + w * 1.35, Y + w * 0.2]]); T.contorno([p, ba], wl(s)); T.relleno([p, ba], k);
    T.sombra(p, mezcla(k, tin('#3a3550'), 0.38), w * 0.7, [0, 1]); T.sombra(ba, mezcla(k, tin('#3a3550'), 0.38), w * 0.4);
    for (const u of [-0.45, 0.05]) T.raya(poli([[X + u * w, Y - w * 0.5], [X + u * w * 0.95, t + w * (rota ? 1.4 : 0.2)]], false), wl(s) * 0.6, mezcla(k, T.tinta, 0.35));
    if (!rota) { const c = poli([[X - w * 1.3, t], [X - w * 1.3, t - w * 0.45], [X + w * 1.3, t - w * 0.45], [X + w * 1.3, t]]); T.pieza([c], k, wl(s), 0); } void id;
  });
  const destello = (color: string, x: number, y: number, r: number, al: number) => { if (lap) return; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, color); q.addColorStop(1, color + '00'); g.globalAlpha = al; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };

  switch (lugar.tipo) {
    case 'cantera': {
      const c = '#a08a78', esc = (a: number) => 7 + 3.4 * Math.floor(nz(a, 7, 1) * 3.4 + 1.7) + nz(a, 60, 2) * 0.5;
      capa(74, (a) => 16 + nz(a, 5, 9) * 7, leja('#8d8690', 0.62));
      const l1 = leja(c, 0.36); capa(46, esc, l1, { linea: 1.6, n: 130 });
      for (const k of [0.3, 0.55, 0.78]) { const p = perfil(46, (a) => esc(a) * k + nz(a, 30, 5) * 0.4, 60); if (p.a.length) T.raya(poli(p.a, false), 1.6 * px, mezcla(l1, tin('#4a3f52'), 0.32)); }
      grua(T, V, Math.PI + 0.46, 38, 21, leja('#4d4a5c', 0.3), 1, px); grua(T, V, Math.PI - 0.62, 52, 24, leja('#4d4a5c', 0.48), -1, px); grua(T, V, 0.4, 44, 22, leja('#4d4a5c', 0.35), 1, px);
      const l2 = leja('#8a7466', 0.12), e2 = (a: number) => Math.max(0, Math.floor((nz(a, 4.2, 7) - 0.02) * 6) * 1.5) + nz(a, 40, 8) * 0.15; capa(24, e2, l2, { linea: 2, n: 130 });
      suelo(mezcla(mezcla(tin('#2f6f80'), '#1f6476', 0.45), L.cielo[1], 0.1), mezcla(L.cielo[2], '#4f93a3', 0.5)); reflejos(T, V, L, fase, sm, hz, px);
      for (let i = 0; i < 7; i++) caja(rnds(i, sm, 61) * 13, -5 - rnd(i, sm, 62) * 12, 1 + rnd(i, 63) * 2.2, 0.3 + rnd(i, 64) * 1.4, 1 + rnd(i, 65), '#a3978a', (F, s) => { T.raya(poli([enF(F, 0.2, 1), enF(F, 0.3, 0.5), enF(F, 0.22, 0)], false), wl(s) * 0.7, mezcla(tin('#a3978a'), T.tinta, 0.4)); });
      rocas(6, '#8d8078', 6, 13, 0.7); break;
    }
    case 'ciudad': {
      const ed = (a: number, f: number, s: number, lo: number, hi: number) => { const c = Math.floor((a + Math.PI) * f); return lo + rnd(c, sm, s) * hi; };
      capa(120, (a) => ed(a, 20, 1, 14, 34), leja('#5f6f92', 0.68), { n: 260 }); capa(80, (a) => ed(a, 13, 2, 8, 24), leja('#54607f', 0.46), { n: 260 });
      suelo(tin('#6f7078'), leja('#8b8d98', 0.5)); manchas(10, 14, tin('#5d5e68'), 0.7);
      for (let i = -9; i < 10; i++) { const p: V3[] = [[i * 2.4, 0, -0.1], [i * 2.4 + 1.2, 0, -0.1], [i * 2.4 + 1.2, 0, 0.1], [i * 2.4, 0, 0.1]]; if (p.every((q) => delante(q) > 0.5)) T.mancha(poli(p.map((q): P2 => { const o = V.p(q); return [o.x, o.y]; })), tin('#e9e3cf'), 0.85); }
      grietas(9, tin('#3f3f4a'), 1.2);
      const cols = ['#b7a99c', '#8f9bb0', '#a88b84', '#c2bba9', '#7d8aa0', '#b39b7a'];
      for (let i = 0; i < 9; i++) { const x = -26 + i * 6.6 + rnds(i, sm, 71) * 0.8, h = 9 + rnd(i, sm, 72) * 15; caja(x, -11 - rnd(i, sm, 73) * 3, 5.6, h, 6, cols[(i + sm) % 6]!, (F, s, b) => {
        const nx = 4, ny = Math.floor(h / 2.1), luz = L.noche || lugar.hora === 'atardecer'; for (let a = 0; a < nx; a++) for (let c = 0; c < ny; c++) { if (rnd(i, a, c, 5) < 0.1) continue; const u = (a + 0.22) / nx, v = (c + 0.32) / ny, e = luz && rnd(i, a, c, 9) > 0.62; T.mancha(poli([enF(F, u, v), enF(F, u + 0.56 / nx, v), enF(F, u + 0.56 / nx, v + 0.46 / ny), enF(F, u, v + 0.46 / ny)]), e ? '#ffe3a0' : leja('#3d4a66', b), 0.9); }
        T.raya(poli([enF(F, 0, 0.98), enF(F, 1, 0.98)], false), wl(s) * 1.4, leja('#4c4a58', b));
      }); }
      for (const x of [-9.5, 0.8, 11]) cosa(x, -7.4, (X, Y, s) => { T.pieza([limbo([X, Y], 0.12 * s, [X, Y - 7.6 * s], 0.08 * s)], tin('#6b6470'), wl(s), 0.05 * s); T.pieza([poli([[X - 0.9 * s, Y - 7 * s], [X + 0.9 * s, Y - 7 * s], [X + 0.9 * s, Y - 6.86 * s], [X - 0.9 * s, Y - 6.86 * s]])], tin('#6b6470'), wl(s) * 0.7, 0); });
      for (let k = 0; k < 2; k++) { const p: P2[] = []; for (let x = -20; x <= 22; x += 1.4) { const u = ((x + 9.5) / 10.3) % 1, v: V3 = [x, 7 - Math.sin(Math.PI * (u < 0 ? u + 1 : u)) * 0.7 - k * 0.3, -7.4]; if (delante(v) > 0.6) { const q = V.p(v); p.push([q.x, q.y]); } } if (p.length > 2) T.raya(curva(p), 1.6 * px, tin('#3d3a48')); }
      rocas(9, '#9a9aa2', 5, 11, 0.6); break;
    }
    case 'bosque': {
      capa(70, (a) => 12 + nz(a, 6, 1) * 6, leja('#5f8a78', 0.66)); capa(38, (a) => 9 + nz(a, 9, 2) * 3 + Math.abs(nz(a, 70, 3)) * 1.6, leja('#3f7358', 0.42), { n: 160 });
      suelo(tin('#6d8a4a'), leja('#5b8a5a', 0.4)); manchas(16, 14, tin('#5b7640'), 0.8); manchas(8, 12, tin('#87a058'), 0.7);
      if (!L.noche && !lap) for (let i = 0; i < 4; i++) { const x = W * (0.1 + i * 0.26) + rnds(i, sm) * 40 * px; g.globalAlpha = 0.13; g.fillStyle = L.astro; g.fill(poli([[x, -10], [x + W * 0.07, -10], [x - W * 0.12, H], [x - W * 0.3, H]])); g.globalAlpha = 1; }
      for (let i = 0; i < 15; i++) { const x = rnds(i, sm, 81) * 24, z = -5.5 - rnd(i, sm, 82) * 20; cosa(x, z, (X, Y, s, b) => {
        const r = (0.28 + rnd(i, 83) * 0.3) * s, h = 13 * s, k = leja('#6b5040', b), p = poli([[X - r * 1.9, Y + r * 0.2], [X - r, Y - r * 1.6], [X - r * 0.8, Y - h], [X + r * 0.8, Y - h], [X + r, Y - r * 1.8], [X + r * 2.1, Y + r * 0.2], [X + r * 0.4, Y - r * 0.2], [X - r * 0.5, Y + r * 0.1]]);
        T.contorno([p], wl(s)); T.relleno([p], k); T.sombra(p, mezcla(k, tin('#251f3a'), 0.45), r * 0.8, [0, 1]); for (let j = 0; j < 3; j++) T.raya(poli([[X + rnds(i, j) * r * 0.5, Y - r * 2 - j * s], [X + rnds(i, j) * r * 0.5, Y - r * 2 - j * s - s * 0.7]], false), wl(s) * 0.7, mezcla(k, T.tinta, 0.4));
        fronda(T, X, Y - 6.6 * s, 2.4 * s, leja('#4b8a52', b), leja('#2c5e4a', b), i + sm, wl(s));
      }); }
      hierba(26, '#5f8f45', 0.34); rocas(5, '#75695a', 6, 12, 0.6); break;
    }
    case 'desierto': {
      capa(90, (a) => { const v = nz(a, 5, 1); return v > 0.05 ? 13 + Math.min(1, (v - 0.05) * 12) * 9 : 5 + v * 4; }, leja('#b5705a', 0.52), { n: 150, linea: 1 });
      const d1 = leja('#dda468', 0.32); capa(46, (a) => 4.2 + nz(a, 4, 2) * 3.4, d1, { linea: 1.2 }); capa(28, (a) => 1.4 + nz(a, 5, 3) * 1.8, leja('#e3ae6e', 0.12), { linea: 1.4 });
      suelo(tin('#e6b673'), leja('#e9bd82', 0.3)); manchas(14, 16, tin('#d79f5f'), 0.8, 2); for (let i = 0; i < 16; i++) { const z = -9 + i * 0.85, p: P2[] = []; for (let x = -12; x <= 12; x += 1.5) { const v: V3 = [x, 0, z + Math.sin(x * 0.8 + i * 1.7) * 0.22]; if (delante(v) > 0.5) { const q = V.p(v); p.push([q.x, q.y]); } } if (p.length > 2) T.raya(curva(p), 1.5 * px, tin('#cd9457')); }
      rocas(8, '#b9775a', 6, 16, 1.1); break;
    }
    case 'templo': {
      capa(110, (a) => 24 + nz(a, 5, 1) * 16, leja('#6e8ba0', 0.66)); capa(60, (a) => 9 + nz(a, 8, 2) * 3 + Math.abs(nz(a, 60, 4)), leja('#4d7a64', 0.42), { n: 140 });
      suelo(tin('#b9b3a8'), leja('#b4b1ac', 0.4)); losas(1.6, 13, tin('#95908a'), 1.6); manchas(8, 12, tin('#a49e95'), 0.6);
      pagoda(T, V, cosas, delante, 0, -17, leja, tin, wl);
      for (const x of [-6.6, 6.6]) for (const z of [-4.6, -10]) cosa(x, z, (X, Y, s, b) => { const k = leja('#8f8c88', b), t = [poli([[X - 0.34 * s, Y], [X - 0.24 * s, Y - 0.3 * s], [X + 0.24 * s, Y - 0.3 * s], [X + 0.34 * s, Y]]), poli([[X - 0.1 * s, Y - 0.3 * s], [X - 0.1 * s, Y - 1.2 * s], [X + 0.1 * s, Y - 1.2 * s], [X + 0.1 * s, Y - 0.3 * s]]), poli([[X - 0.27 * s, Y - 1.2 * s], [X - 0.27 * s, Y - 1.7 * s], [X + 0.27 * s, Y - 1.7 * s], [X + 0.27 * s, Y - 1.2 * s]]), poli([[X - 0.52 * s, Y - 1.66 * s], [X - 0.1 * s, Y - 2.05 * s], [X + 0.1 * s, Y - 2.05 * s], [X + 0.52 * s, Y - 1.66 * s]])]; T.pieza(t, k, wl(s), 0.09 * s); T.mancha(poli([[X - 0.15 * s, Y - 1.3 * s], [X - 0.15 * s, Y - 1.6 * s], [X + 0.15 * s, Y - 1.6 * s], [X + 0.15 * s, Y - 1.3 * s]]), '#ffd98a'); destello('#ffd98a', X, Y - 1.45 * s, 1.4 * s, L.noche ? 0.7 : 0.25); });
      break;
    }
    case 'cielo': {
      const bulto = (an: number, f: number, s: number) => { const u = (an + Math.PI) * f, c = Math.floor(u); let h = 0; for (let j = -1; j <= 1; j++) { const r = 0.55 + rnd(c + j, sm, s) * 0.45, d = u - (c + j + 0.5); if (Math.abs(d) < r) h = Math.max(h, Math.sqrt(r * r - d * d)); } return h; };
      const base = (d: number, y: number, k: number, s: number) => { const { a } = perfil(d, (an) => y + (bulto(an + fase * 0.0004, 7, s) * 3.2 + bulto(an + fase * 0.0004, 17, s + 1) * 1.1) * (d / 34), 150); if (!a.length) return; const c = mezcla(L.nube, L.bruma, k); T.relleno([poli([...a, [W * 1.4, H * 3], [-W * 0.4, H * 3]])], c); T.raya(poli(a, false), 1.4 * px, mezcla(c, L.nubeS, lap ? 0.9 : 0.35)); T.relleno([poli([...a.map(([x, yy]): P2 => [x + 14 * px, yy + H * 0.05]), [W * 1.4, H * 3], [-W * 0.4, H * 3]])], mezcla(c, L.nubeS, 0.42)); };
      base(110, -12, 0.6, 1); base(56, -10, 0.36, 5); base(26, -7.6, 0.08, 9); break;
    }
    case 'mar': {
      capa(150, (a) => Math.max(0, nz(a, 6, 1) - 0.12) * 46, leja('#5d7f96', 0.6), { n: 120 }); suelo(tin('#1f6f9a'), mezcla(L.cielo[2], tin('#4d9dbd'), 0.35)); reflejos(T, V, L, fase, sm, hz, px);
      for (let i = 0; i < 15; i++) { const z = -26 + i * 2, am = 0.16; const p: P2[] = [], q: P2[] = []; for (let x = -26; x <= 26; x += 1.1) { const h = Math.max(0, Math.sin(x * 0.7 + i * 2.3 + fase * 0.07) + Math.sin(x * 1.63 - fase * 0.05 + i) * 0.6) * am, v: V3 = [x, h, z + Math.sin(x * 0.3 + i) * 0.5]; if (delante(v) < 0.7) continue; const o = V.p(v), o2 = V.p([v[0], h * 0.25 - 0.03, v[2] + 0.12]); p.push([o.x, o.y]); q.push([o2.x, o2.y]); } if (p.length > 3) { T.mancha(poli([...p, ...q.reverse()]), mezcla(tin('#7cc6de'), L.nube, 0.4), 0.75); } }
      rocas(6, '#5f6b78', 9, 20, 1.5); break;
    }
    case 'nieve': {
      const pico = (a: number, f: number, s: number) => { const v = (a + Math.PI) * f, c = Math.floor(v), u = v - c, h0 = rnd(c, sm, s), h1 = rnd(c + 1, sm, s); return lerp(h0, h1, u) + Math.abs(nz(a, f * 3, s)) * 0.3; };
      const m = (d: number, h: number, f: number, s: number, k: number) => { const a = capa(d, (x) => h * (0.35 + pico(x, f, s)), leja('#7f97b8', k), { n: 150, linea: 1.1 }); if (a.length) { const y = a.map(([x, yy], i): P2 => [x, yy + (10 + Math.abs(Math.sin(i * 1.9)) * 26) * px]); T.relleno([poli([...a, ...y.reverse()])], leja('#f6faff', k * 0.7)); } };
      m(130, 40, 4, 1, 0.5); m(80, 20, 6, 5, 0.34);
      suelo(tin('#eef5fc'), leja('#dbe8f5', 0.25)); manchas(14, 15, tin('#c9dbee'), 0.8, 3);
      for (let i = 0; i < 16; i++) cosa(rnds(i, sm, 91) * 24, -8 - rnd(i, sm, 92) * 18, (X, Y, s, b) => { const k = leja('#3f6a63', b), n = leja('#f2f8ff', b), h = (3.6 + rnd(i, 93) * 2.6) * s; T.pieza([limbo([X, Y], 0.13 * s, [X, Y - h * 0.3], 0.1 * s)], leja('#5d463c', b), wl(s), 0); for (let j = 0; j < 4; j++) { const y = Y - h * (0.16 + j * 0.2), w = h * (0.3 - j * 0.058), p = poli([[X - w, y], [X, y - h * 0.34], [X + w, y], [X + w * 0.45, y - h * 0.03], [X, y + h * 0.02], [X - w * 0.45, y - h * 0.03]]); T.contorno([p], wl(s)); T.relleno([p], k); T.mancha(poli([[X - w * 0.62, y - h * 0.13], [X, y - h * 0.34], [X + w * 0.62, y - h * 0.13], [X + w * 0.2, y - h * 0.16], [X - w * 0.2, y - h * 0.11]]), n); } });
      rocas(5, '#a9bccf', 6, 13, 0.8); break;
    }
    case 'volcan': {
      const p0 = V.rumbo(Math.PI + 0.2); capa(120, (a) => { const d = Math.abs(a + 0.2); return Math.max(8 + nz(a, 8, 1) * 5, 58 - Math.max(0, d - 0.045) * 150); }, leja('#4d3b48', 0.36), { n: 170, linea: 1.4 });
      if (p0.ve) { const s = V.F / 120, y0 = hz - 57 * s; for (let i = 0; i < 6; i++) { const r = (7 + i * 4) * s; T.mancha(circulo(p0.x + Math.sin(i * 1.3 + fase * 0.01) * 5 * s + i * 4 * s, y0 - i * 8 * s, r), mezcla(tin('#5a4650'), L.nubeS, i / 8), 0.8); } destello('#ff7a30', p0.x, y0, 26 * s, 0.85); for (const k of [-1, 0, 1]) { const q: P2[] = []; for (let i = 0; i <= 8; i++) q.push([p0.x + (k * (3 + i * 3.2) + Math.sin(i * 1.7 + k) * 2) * s, y0 + i * 6.4 * s]); T.raya(curva(q), 2.6 * s, '#ff6a2a'); T.raya(curva(q), 1.1 * s, '#ffd36a'); } }
      capa(40, (a) => 4 + nz(a, 9, 4) * 4, leja('#3f323a', 0.14), { linea: 1.6, n: 120 });
      suelo(tin('#4a3c42'), leja('#5b4348', 0.3)); manchas(12, 14, tin('#392e35'), 0.8); grietas(15, '#ffd36a', 1.8, '#ff5a22'); for (let i = 0; i < 5; i++) { const x = rnds(i, sm, 95) * 11, z = -3 - rnd(i, sm, 96) * 9; charco(x, z, 1.5, 0.9, '#ff5a22'); charco(x, z, 1.1, 0.6, '#ffb84a'); }
      rocas(10, '#3b3236', 5, 14, 1); break;
    }
    case 'estadio': {
      const muro = leja('#b58a62', 0.05), R = 25, col = ['#d8685c', '#e8c86a', '#5f8fc0', '#efe9df', '#6fa07a', '#4b4660'];
      capa(R + 13, () => 15.5, leja('#8d8494', 0.22), { linea: 1.6 }); capa(R + 9, () => 14, leja('#6f6a86', 0.2), { linea: 1.2 });
      for (let f = 6; f >= 0; f--) { const h = 3.4 + f * 1.5, d = R + 1 + f * 1.1, n = 74; capa(d, () => h, leja(f % 2 ? '#7d7690' : '#8a839c', 0.12 + f * 0.03), { n: 24 }); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + f * 0.04, v: V3 = [Math.sin(a) * d, h + 0.2, Math.cos(a) * d]; if (delante(v) < 2) continue; const q = V.p(v); if (q.x < -20 || q.x > W + 20) continue; const y = q.y - Math.abs(Math.sin(fase * 0.3 + i * 1.7 + f)) * 0.22 * q.s, c = leja(col[(i * 7 + f * 3) % 6]!, 0.16); T.mancha(circulo(q.x, y - 0.42 * q.s, 0.3 * q.s), leja('#e6b98f', 0.16)); T.mancha(elipse(q.x, y + 0.1 * q.s, 0.5 * q.s, 0.42 * q.s), c); } }
      capa(R, () => 3, muro, { linea: 2.2, n: 40 }); const ba = perfil(R, () => 2.5, 40), bb = perfil(R, () => 2.1, 40); if (ba.a.length) T.mancha(poli([...ba.a, ...bb.a.reverse()]), tin('#c8483c'));
      for (const a of [Math.PI - 0.62, Math.PI + 0.62, 0.7, -0.7]) { const q = V.rumbo(a); if (q.ve) { const s = V.F / 40, y = hz - 22 * s; T.raya(poli([[q.x, hz - 8 * s], [q.x, y]], false), 0.6 * s, tin('#5b566b')); T.mancha(poli([[q.x - 3 * s, y], [q.x + 3 * s, y], [q.x + 3 * s, y - 2.4 * s], [q.x - 3 * s, y - 2.4 * s]]), '#fffbe6'); destello('#fffbe6', q.x, y - 1.2 * s, 10 * s, 0.5); } }
      suelo(tin('#d2bf9a'), leja('#d9c8a6', 0.15)); losas(2.4, 14.4, tin('#b7a27c'), 1.5); for (const r of [6.4, 6.8]) { const q: P2[] = []; for (let i = 0; i <= 60; i++) { const v: V3 = [Math.cos((i / 60) * TAU) * r * 1.3, 0, Math.sin((i / 60) * TAU) * r]; if (delante(v) > 0.6) { const o = V.p(v); q.push([o.x, o.y]); } else if (q.length > 2) { T.raya(curva(q), 2.6 * px, tin('#f4ecd9')); q.length = 0; } } if (q.length > 2) T.raya(curva(q), 2.6 * px, tin('#f4ecd9')); }
      break;
    }
    case 'ruinas': {
      capa(100, (a) => 16 + nz(a, 5, 1) * 10, leja('#7f8f8a', 0.64)); capa(48, (a) => 5 + nz(a, 6, 2) * 3, leja('#77906a', 0.38), { linea: 1.1 });
      suelo(tin('#a9a27f'), leja('#a5a585', 0.35)); losas(2.1, 10.5, tin('#8a8468'), 1.5); manchas(16, 14, tin('#7f9458'), 0.75);
      for (let i = 0; i < 11; i++) { const x = -15 + i * 3 + rnds(i, sm, 97) * 0.7, z = -6.5 - (i % 3) * 3.4; columna(x, z, 2.2 + rnd(i, sm, 98) * 4.6, 0.46, '#cfc6ad', rnd(i, sm, 99) > 0.28, i); }
      caja(-7, -15, 1.6, 7, 1.6, '#c3b99c'); caja(-1.6, -15, 1.6, 7, 1.6, '#c3b99c'); caja(-4.3, -15, 7.4, 1.5, 1.6, '#cdc3a7', (F, s) => { for (let i = 1; i < 6; i++) T.raya(poli([enF(F, i / 6, 0), enF(F, i / 6, 1)], false), wl(s) * 0.7, tin('#8f8770')); }, 7);
      hierba(24, '#74904c', 0.36); rocas(8, '#b1a88d', 5, 12, 0.75); break;
    }
    case 'pradera': {
      capa(130, (a) => 18 + nz(a, 4, 1) * 11, leja('#6f96ae', 0.6)); capa(70, (a) => 6.4 + nz(a, 4, 2) * 4.4, leja('#69a05e', 0.36), { linea: 1 }); capa(36, (a) => 2.2 + nz(a, 5, 3) * 2.2, leja('#7bb35c', 0.14), { linea: 1.2 });
      suelo(tin('#83ba58'), leja('#8cc06a', 0.25)); manchas(18, 16, tin('#6ea64c'), 0.85, 3); manchas(8, 13, tin('#a3d06e'), 0.8, 3);
      for (const [x, z] of [[-13, -17], [15, -21], [4, -30]] as const) cosa(x, z, (X, Y, s, b) => { T.pieza([limbo([X, Y], 0.4 * s, [X, Y - 3 * s], 0.24 * s)], leja('#7a5a44', b), wl(s), 0.2 * s, false); fronda(T, X, Y - 4.4 * s, 2.7 * s, leja('#5a9a4c', b), leja('#397a4a', b), sm + 3, wl(s)); });
      hierba(44, '#5f9f45', 0.38); rocas(4, '#8f8a86', 7, 13, 0.7); break;
    }
  }
  cosas.sort((a, b) => b.z - a.z); for (const c of cosas) c.d();
}

/** Cúmulo: perfil redondeado con base plana y vientre en sombra. */
function nube(T: Trazo, V: Vista, a: number, e: number, tam: number, sm: number, L: Luz, hz: number): void {
  const p = V.rumbo(a); if (!p.ve) return;
  const s = V.F * tam, y = hz - e * V.F; if (p.x < -s * 1.4 || p.x > V.W + s * 1.4 || y < -s || y > V.H + s) return;
  const bs = Array.from({ length: 6 }, (_, i) => ({ x: ((i + 0.5) / 6) * 2 - 1, r: 0.2 + rnd(sm, i) * 0.26 * (1.25 - Math.abs(((i + 0.5) / 6) * 2 - 1)) }));
  const alto = (u: number) => { let h = 0; for (const b of bs) { const d = u - b.x * 0.8; if (Math.abs(d) < b.r) h = Math.max(h, Math.sqrt(b.r * b.r - d * d) * 1.25); } return h; };
  const ar: P2[] = [], so: P2[] = []; for (let i = 0; i <= 46; i++) { const u = (i / 46) * 2.1 - 1.05, h = alto(u); ar.push([p.x + u * s, y - h * s]); so.push([p.x + u * s, y - Math.min(h, Math.max(0, alto(u - 0.07) * 0.62 - 0.05)) * s]); }
  const c = mezcla(L.nube, L.cielo[1], 0.12); T.relleno([poli(ar)], c); T.mancha(poli(so), mezcla(L.nubeS, L.cielo[1], 0.2), 0.75);
  if (T.modo === 'lapiz') T.raya(poli(ar), 1.2 * T.esc);
}
function fronda(T: Trazo, X: number, Y: number, r: number, c: string, s: string, sm: number, w: number): void {
  const ps: P2[] = []; const n = 15; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = r * (0.82 + rnd(sm, i, 5) * 0.4); ps.push([X + Math.cos(a) * k * 1.25, Y + Math.sin(a) * k * 0.8]); }
  const p = curva(ps, true); T.contorno([p], w); T.relleno([p], c); T.sombra(p, s, r * 0.42);
  for (let i = 0; i < 5; i++) { const x = X + rnds(sm, i, 7) * r * 0.7, y = Y + rnds(sm, i, 8) * r * 0.4, k = r * 0.16; T.raya(curva([[x - k, y], [x - k * 0.4, y + k * 0.6], [x + k * 0.3, y], [x + k, y + k * 0.5]]), w * 0.7, s); }
}
/** Grúa partida, solo silueta. */
function grua(T: Trazo, V: Vista, a: number, d: number, h: number, color: string, lado: number, px: number): void {
  const x0 = Math.sin(a) * d, z0 = Math.cos(a) * d, r = V.r, P = (u: number, v: number): P2 => { const q = V.p([x0 + r[0] * u, v, z0 + r[2] * u]); return [q.x, q.y]; };
  if ((x0 - V.cam.ojo[0]) * V.f[0] + (z0 - V.cam.ojo[2]) * V.f[2] < 6) return;
  const w = clamp((V.F / d) * 0.22, 1 * px, 5 * px), l = (p: P2[]) => T.raya(poli(p, false), w, color);
  l([P(-0.8, 0), P(-0.6, h)]); l([P(0.8, 0), P(0.6, h)]); for (let i = 0; i < 8; i++) l([P(i % 2 ? -0.75 : 0.75, (i / 8) * h), P(i % 2 ? 0.7 : -0.7, ((i + 1) / 8) * h)]);
  const b = (t: number): P2 => P(lado * (0.4 + t * 9), h + 0.4 + t * 1.4), c = (t: number): P2 => P(lado * (0.4 + t * 9), h - 0.6 + t * 1.6); l([b(0), b(1)]); l([c(0), c(1)]); for (let i = 0; i < 6; i++) l([b(i / 6), c((i + 1) / 6)]);
  const q = (t: number, k: number): P2 => P(lado * (9.4 + t * 2.4 + k * 0.6), h + 1.6 - t * 9); l([q(0, 0), q(1, 0)]); l([q(0, 1), q(0.86, 1)]); for (let i = 0; i < 5; i++) l([q(i / 6, 0), q((i + 1) / 6, 1)]); l([P(-lado * 0.4, h + 0.4), P(-lado * 5, h + 0.2)]); T.mancha(poli([P(-lado * 3.6, h + 0.6), P(-lado * 5.4, h + 0.6), P(-lado * 5.4, h - 1.2), P(-lado * 3.6, h - 1.2)]), color);
  l([b(0.5), P(lado * 0.2, h + 3)]); l([P(lado * 0.2, h + 3), P(-lado * 4, h + 0.4)]);
}
/** Brillos horizontales sobre el agua. */
function reflejos(T: Trazo, V: Vista, L: Luz, fase: number, sm: number, hz: number, px: number): void {
  const { W, H } = V; if (hz > H) return;
  const alto = Math.max(20, H - Math.max(0, hz));
  for (let i = 0; i < 46; i++) {
    const t = rnd(i, sm, 51) ** 1.8, y = Math.max(0, hz) + t * alto, w = (18 + 150 * t) * px * (0.5 + rnd(i, 52)), x = ((rnd(i, sm, 53) * 1.3 - 0.15) * W + Math.sin(fase * 0.06 + i) * 14 * px * (0.3 + t) + W) % (W * 1.3) - W * 0.1, h = (0.8 + 3.4 * t) * px;
    T.mancha(poli([[x - w / 2, y], [x - w * 0.1, y - h], [x + w / 2, y], [x + w * 0.12, y + h]]), i % 3 ? L.nube : L.cielo[0], i % 3 ? 0.55 : 0.28);
  }
  const p = V.rumbo(Math.PI - 0.34); if (p.ve && (L === LUCES.atardecer || L === LUCES.amanecer || L.noche)) for (let i = 0; i < 16; i++) { const t = (i / 16) ** 1.5, y = Math.max(0, hz) + t * alto, w = (10 + 80 * t) * px * (0.6 + rnd(i, Math.floor(fase / 4), 3) * 0.8); T.mancha(elipse(p.x + rnds(i, Math.floor(fase / 4)) * 8 * px, y, w, (1 + 3 * t) * px), L.astro, 0.75); }
}
function pagoda(T: Trazo, V: Vista, cosas: { z: number; d: () => void }[], delante: (p: V3) => number, x: number, z: number, leja: (c: string, k: number) => string, tin: (c: string) => string, wl: (s: number) => number): void {
  const c: V3 = [x, 0, z]; if (delante(c) < 4) return; const q = V.p(c), s = q.s, X = q.x, Y = q.y, b = 0.1;
  cosas.push({ z: q.z, d: () => {
    const P = (u: number, v: number): P2 => [X + u * s, Y - v * s], ro = leja('#b5443a', b), pa = leja('#e9dfca', b), te = leja('#4a5668', b), w = wl(s) * 1.2;
    for (let i = 0; i < 4; i++) T.pieza([poli([P(-6.4 + i * 0.35, i * 0.3), P(6.4 - i * 0.35, i * 0.3), P(6.4 - i * 0.35, (i + 1) * 0.3), P(-6.4 + i * 0.35, (i + 1) * 0.3)])], leja('#a8a29a', b), w * 0.7, 0);
    T.pieza([poli([P(-4.8, 1.2), P(4.8, 1.2), P(4.8, 4.6), P(-4.8, 4.6)])], pa, w, 0); T.pieza([poli([P(-1.2, 1.2), P(1.2, 1.2), P(1.2, 3.9), P(-1.2, 3.9)])], leja('#5d3a34', b), w * 0.8, 0);
    for (const u of [-4.7, -2.9, -1.4, 1.4, 2.9, 4.7]) T.pieza([poli([P(u - 0.19, 1.2), P(u + 0.19, 1.2), P(u + 0.19, 4.6), P(u - 0.19, 4.6)])], ro, w * 0.8, 0.1 * s);
    const techo = (y: number, a: number, h: number, r: number) => { const p = new Path2D(), A = P(-a, y), B = P(a, y), C = P(r, y + h), D = P(-r, y + h); p.moveTo(A[0], A[1]); p.quadraticCurveTo(...P(-a * 0.62, y + h * 0.1), D[0], D[1]); p.lineTo(C[0], C[1]); p.quadraticCurveTo(...P(a * 0.62, y + h * 0.1), B[0], B[1]); p.quadraticCurveTo(...P(0, y - 0.5), A[0], A[1]); p.closePath(); T.pieza([p], te, w, 0.3 * s); for (let i = -5; i <= 5; i++) T.raya(poli([P((i / 5.4) * a * 0.82, y + 0.02), P((i / 5.4) * r * 0.95, y + h * 0.96)], false), w * 0.45, leja('#2e3748', b)); };
    techo(4.5, 7.4, 1.9, 3.6); T.pieza([poli([P(-3, 6.3), P(3, 6.3), P(3, 7.9), P(-3, 7.9)])], pa, w, 0); for (const u of [-2.9, -1, 1, 2.9]) T.pieza([poli([P(u - 0.14, 6.3), P(u + 0.14, 6.3), P(u + 0.14, 7.9), P(u - 0.14, 7.9)])], ro, w * 0.7, 0); techo(7.8, 5, 2.2, 1.3);
    T.pieza([limbo(P(-1.4, 10), 0.14 * s, P(1.4, 10), 0.14 * s)], tin('#d9a441'), w, 0);
  } });
}
