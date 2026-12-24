// Efectos de animación: líneas de velocidad, impactos, auras, rayos, humo, escombros y técnicas.
import type { Elemento } from '../nucleo/tipos';
import { type V3, TAU, clamp, ease, lerp, rnd, rnds } from './mates';
import { mezcla } from './fondo';
import { type P2, type Trazo, type Vista, casco, circulo, elipse, poli } from './trazo';

/** Colores de cada elemento: núcleo, cuerpo y borde. */
export const PALETA: Record<Elemento, [string, string, string]> = {
  fuego: ['#fff3b8', '#ff9a2e', '#d8301c'], rayo: ['#ffffff', '#9fe8ff', '#3b7fe0'], hielo: ['#ffffff', '#b9ecff', '#5aa6d8'],
  viento: ['#ffffff', '#c9f5df', '#5fbf9a'], agua: ['#f2fdff', '#6fc9ef', '#1f6fb8'], tierra: ['#f4dfb6', '#b98552', '#6d4a33'],
  luz: ['#ffffff', '#fff0a6', '#f0b63a'], sombra: ['#d9c2ff', '#6a4a9c', '#251a3a'], energia: ['#ffffff', '#a9f2e4', '#2fa99a'], metal: ['#ffffff', '#cfd9e6', '#7485a0'],
};
/** Colores finales del luchador: el aura elegida manda sobre la del elemento. */
export const coloresDe = (el: Elemento, aura: string): [string, string, string] => [PALETA[el][0], aura, PALETA[el][2]];

const suelta = (T: Trazo, color: string) => { T.g.fillStyle = color; };

/** Fondo de velocidad: franjas afiladas que cruzan el cuadro. */
export function lineasVelocidad(T: Trazo, W: number, H: number, ang: number, fase: number, colores: [string, string, string], fondo: boolean, dens = 1): void {
  const g = T.g, R = Math.hypot(W, H), lap = T.modo === 'lapiz';
  g.save();
  if (fondo) { g.fillStyle = lap ? '#fbfbf8' : colores[2]; g.fillRect(-W, -H, W * 3, H * 3); }
  g.translate(W / 2, H / 2); g.rotate(ang);
  const n = Math.round(64 * dens);
  for (let i = 0; i < n; i++) {
    const y = rnds(i, fase, 1) * R * 0.62, l = R * (0.25 + rnd(i, fase, 2) * 0.9), x = rnds(i, fase, 3) * R * 0.7, w = (0.8 + rnd(i, fase, 4) ** 3 * (fondo ? 22 : 7)) * T.esc;
    suelta(T, lap ? '#8f9ac2' : fondo ? (i % 3 ? colores[1] : colores[0]) : i % 4 ? '#ffffff' : colores[1]); g.globalAlpha = lap ? 0.4 : fondo ? 0.55 : 0.6;
    g.beginPath(); g.moveTo(x - l / 2, y); g.lineTo(x, y - w / 2); g.lineTo(x + l / 2, y); g.lineTo(x, y + w / 2); g.closePath(); g.fill();
  }
  g.restore(); g.globalAlpha = 1;
}
/** Líneas de foco: cuñas desde el borde hacia el punto de interés. */
export function lineasFoco(T: Trazo, W: number, H: number, cx: number, cy: number, r0: number, fase: number, color: string, dens = 1): void {
  const g = T.g, R = Math.hypot(W, H) * 1.1, n = Math.round(70 * dens);
  g.fillStyle = T.modo === 'lapiz' ? '#5b689a' : color; g.globalAlpha = T.modo === 'lapiz' ? 0.55 : 0.9; g.beginPath();
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnds(i, fase) * 0.05, r = r0 * (0.95 + rnd(i, fase, 2) * 0.7), w = (0.003 + rnd(i, fase, 3) ** 2 * 0.016); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R); g.lineTo(cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R); g.closePath(); }
  g.fill(); g.globalAlpha = 1;
}
function erizo(x: number, y: number, r: number, k: number, n: number, sm: number, dir?: number, alarga = 1): Path2D {
  const ps: P2[] = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU + rnds(sm, i, 3) * 0.07; let q = i % 2 ? r * k * (0.75 + rnd(sm, i) * 0.4) : r * (0.55 + rnd(sm, i, 1) * 0.6); if (dir !== undefined) q *= 1 + (alarga - 1) * Math.max(0, Math.cos(a - dir)) ** 3; ps.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } return poli(ps);
}
/** Estrella de impacto: `t` de 0 a 1. */
export function impacto(T: Trazo, x: number, y: number, r: number, t: number, fase: number, col: [string, string, string], dir = 0): void {
  if (t < 0 || t >= 1) return;
  const g = T.g, e = ease.out5(clamp(t * 1.6)), lap = T.modo === 'lapiz', q = r * (0.45 + 0.75 * e), f = 1 - clamp((t - 0.4) / 0.6);
  if (t < 0.62) {
    const o = erizo(x, y, q * 1.25, 0.34, 15, fase, dir, 1.6), m = erizo(x, y, q * 0.95, 0.36, 13, fase + 5, dir, 1.5), c = erizo(x, y, q * 0.62, 0.45, 11, fase + 9, dir, 1.4);
    if (lap) { T.contorno([o], 1.6 * T.esc); T.relleno([o], '#ffffff'); T.contorno([c], 1.1 * T.esc); }
    else { g.fillStyle = col[2]; g.fill(o); g.fillStyle = col[1]; g.fill(m); g.fillStyle = '#ffffff'; g.fill(c); }
  }
  g.strokeStyle = lap ? '#5b689a' : '#ffffff'; g.globalAlpha = f;
  for (let i = 0; i < 2; i++) { g.lineWidth = Math.max(1, r * 0.09 * f * (1 - i * 0.4)); g.stroke(elipse(x, y, q * (1.5 + i * 0.55) * (0.6 + e), q * (1.5 + i * 0.55) * (0.6 + e) * 0.86, dir)); }
  for (let i = 0; i < 16; i++) { const a = rnd(i, 61) * TAU, d = q * (1 + e * (1.2 + rnd(i, 62) * 2.2)), l = r * 0.34 * f * (0.5 + rnd(i, 63)); g.lineWidth = Math.max(1, r * 0.035 * f); g.strokeStyle = lap ? '#5b689a' : i % 2 ? col[1] : '#ffffff'; g.beginPath(); g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); g.lineTo(x + Math.cos(a) * (d + l), y + Math.sin(a) * (d + l)); g.stroke(); }
  g.globalAlpha = 1;
}
/** Aura: lenguas que suben alrededor del cuerpo. `caja` = [x0, y0, x1, y1] del luchador en pantalla. */
export function aura(T: Trazo, caja: [number, number, number, number], fase: number, col: [string, string, string], fuerza: number): void {
  if (fuerza <= 0.02) return; const [x0, y0, x1, y1] = caja, g = T.g, cx = (x0 + x1) / 2, w = Math.max(12, (x1 - x0) / 2), h = y1 - y0, lap = T.modo === 'lapiz';
  const capa = (k: number, color: string, al: number, sm: number) => {
    const n = 26, ps: P2[] = [], W2 = w * (1.05 + 0.75 * k), Hh = h * (1.06 + 0.42 * k * fuerza), by = y1 + h * 0.03;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = Math.PI + u * Math.PI, ex = Math.cos(a) * W2, ey = Math.sin(a) * Hh, on = i % 2 ? 1 : 0.8 - 0.1 * rnd(i, sm);
      const lat = 1 - Math.abs(u - 0.5) * 2, l = on * (1 + rnds(i, fase, sm) * 0.09), sube = i % 2 ? (0.08 + 0.2 * rnd(i, fase, sm + 1)) * h * k * fuerza * (0.35 + lat) : 0;
      ps.push([cx + ex * l + rnds(i, fase, sm + 2) * w * 0.05, by + ey * l - sube]);
    }
    for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; ps.push([cx + Math.cos(a) * W2 * 0.86, by + Math.sin(a) * h * 0.05 * (i % 2 ? 1.5 : 0.8)]); }
    const p = poli(ps); g.globalAlpha = (lap ? 0.16 : al) * clamp(fuerza * 1.3); g.fillStyle = color; g.fill(p); if (lap) { g.globalAlpha = 0.6; g.strokeStyle = '#6f7db2'; g.lineWidth = 1.3 * T.esc; g.stroke(p); } g.globalAlpha = 1;
  };
  capa(1, col[2], 0.42, 1); capa(0.68, col[1], 0.6, 7); capa(0.34, col[0], 0.62, 13);
  for (let i = 0; i < 16; i++) { const t = (rnd(i, 71) + fase * (0.03 + rnd(i, 72) * 0.04)) % 1, x = cx + rnds(i, 73) * w * 1.7, y = y1 - t * h * 1.5, l = h * 0.09 * (1 - t) * (0.5 + rnd(i, 74)); g.globalAlpha = (1 - t) * 0.9; suelta(T, lap ? '#6f7db2' : i % 3 ? col[1] : col[0]); g.beginPath(); g.moveTo(x, y - l); g.lineTo(x + l * 0.16, y); g.lineTo(x, y + l * 0.5); g.lineTo(x - l * 0.16, y); g.closePath(); g.fill(); }
  g.globalAlpha = 1;
}
/** Energía que sube detrás de un primer plano: lenguas verticales en todo el cuadro. */
export function ascenso(T: Trazo, W: number, H: number, fase: number, col: [string, string, string], fuerza: number): void {
  const g = T.g, lap = T.modo === 'lapiz';
  for (const [c, n, a, sm] of [[col[2], 11, 0.4, 1], [col[1], 14, 0.45, 2], [col[0], 12, 0.4, 3]] as const) { g.fillStyle = lap ? '#8f9ac2' : c; g.globalAlpha = (lap ? 0.2 : a) * clamp(fuerza); for (let i = 0; i < n; i++) { const x = rnd(i, sm, 4) * W, w = W * (0.012 + rnd(i, sm, 5) * 0.05), y = (((rnd(i, sm, 6) * 1.6 - fase * (0.05 + rnd(i, sm, 7) * 0.05)) % 1.6) + 1.6) % 1.6, l = H * (0.4 + rnd(i, sm, 8) * 0.6), y0 = y * H; g.beginPath(); g.moveTo(x, y0 - l); g.quadraticCurveTo(x + w * 0.4, y0 - l * 0.35, x + w * 0.5, y0); g.quadraticCurveTo(x, y0 + l * 0.24, x - w * 0.5, y0); g.quadraticCurveTo(x - w * 0.4, y0 - l * 0.35, x, y0 - l); g.fill(); } }
  g.globalAlpha = 1;
}
/** Relámpago quebrado con ramas. */
export function relampago(T: Trazo, a: P2, b: P2, w: number, sm: number, col: [string, string, string], ramas = 2, caos = 0.22): void {
  const g = T.g, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 2) return;
  const n = clamp(Math.round(d / (28 * T.esc)), 4, 16), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, ps: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, o = i === 0 || i === n ? 0 : rnds(sm, i, 4) * d * caos * Math.sin(Math.PI * t); ps.push([lerp(a[0], b[0], t) + nx * o, lerp(a[1], b[1], t) + ny * o]); }
  const cinta = (k: number): Path2D => { const l: P2[] = [], r: P2[] = []; ps.forEach((p, i) => { const q = w * k * (1 - (i / n) * 0.65) * (i % 2 ? 1 : 0.6); l.push([p[0] + nx * q, p[1] + ny * q]); r.push([p[0] - nx * q, p[1] - ny * q]); }); return poli([...l, ...r.reverse()]); };
  if (T.modo === 'lapiz') { T.contorno([cinta(0.6)], 0.9 * T.esc); g.fillStyle = '#ffffff'; g.fill(cinta(0.6)); }
  else { g.globalAlpha = 0.4; g.fillStyle = col[2]; g.fill(cinta(2.4)); g.globalAlpha = 0.95; g.fillStyle = col[1]; g.fill(cinta(1.25)); g.fillStyle = '#ffffff'; g.fill(cinta(0.55)); g.globalAlpha = 1; }
  for (let i = 0; i < ramas; i++) { const k = ps[1 + Math.floor(rnd(sm, i, 9) * (n - 2))]!, an = Math.atan2(b[1] - a[1], b[0] - a[0]) + (rnd(sm, i, 10) < 0.5 ? -1 : 1) * (0.5 + rnd(sm, i, 11) * 0.7), l = d * (0.14 + rnd(sm, i, 12) * 0.22); relampago(T, k, [k[0] + Math.cos(an) * l, k[1] + Math.sin(an) * l], w * 0.5, sm + i * 17 + 3, col, 0, caos); }
}
export function chispas(T: Trazo, x: number, y: number, r: number, t: number, sm: number, col: [string, string, string], n = 22, dir?: number): void {
  if (t < 0 || t >= 1) return; const g = T.g;
  for (let i = 0; i < n; i++) { const a = dir === undefined ? rnd(i, sm, 1) * TAU : dir + rnds(i, sm, 1) * 0.9, v = 0.35 + rnd(i, sm, 2), d = r * v * ease.out3(t) * 1.5, gx = x + Math.cos(a) * d, gy = y + Math.sin(a) * d + r * 0.7 * t * t, l = r * 0.24 * (1 - t) * v, b = Math.atan2(Math.sin(a) * v + 1.4 * t, Math.cos(a) * v), w = Math.max(0.8, r * 0.022 * (1 - t)) ; g.fillStyle = T.modo === 'lapiz' ? '#5b689a' : i % 3 ? col[1] : '#ffffff'; g.beginPath(); g.moveTo(gx + Math.cos(b) * l, gy + Math.sin(b) * l); g.lineTo(gx - Math.sin(b) * w, gy + Math.cos(b) * w); g.lineTo(gx - Math.cos(b) * l, gy - Math.sin(b) * l); g.lineTo(gx + Math.sin(b) * w, gy - Math.cos(b) * w); g.closePath(); g.fill(); }
}
/** Nube de polvo con volumen: sale en anillo desde el golpe y se queda pegada al suelo. */
export function polvo(T: Trazo, V: Vista, p: V3, r: number, t: number, sm: number, color: string, sombra: string, n = 9, dir = 0): void {
  if (t < 0 || t >= 1) return; const lejos: { x: number; y: number; r: number }[] = [], e = ease.out3(t), m = n * 2;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * TAU + rnds(i, sm) * 0.3, d = r * e * (0.72 + rnd(i, sm, 2) * 0.5), vida = clamp(1 - t * (0.75 + rnd(i, sm, 5) * 0.5)) ** 0.55;
    const k = r * (0.07 + 0.12 * rnd(i, sm, 4)) * (0.5 + 0.9 * e) * vida, q = V.p([p[0] + Math.cos(a) * d + dir * e * r * 0.7, p[1] + k * 0.7 + r * 0.16 * rnd(i, sm, 3) * e, p[2] + Math.sin(a) * d * 0.5]);
    if (q.z <= 0.5) continue; const R = q.s * k, u = rnds(i, sm, 6) < 0 ? -1 : 1;
    lejos.push({ x: q.x, y: q.y, r: R }, { x: q.x + u * R * 0.95, y: q.y + R * 0.3, r: R * (0.5 + 0.2 * rnd(i, sm, 7)) }, { x: q.x - u * R * 0.85, y: q.y + R * 0.42, r: R * (0.38 + 0.2 * rnd(i, sm, 8)) });
  }
  humo(T, lejos, color, sombra, 1 - clamp((t - 0.55) / 0.45), r * V.p(p).s * 0.008);
}
/** Bolas de humo pintadas como una sola masa opaca. `vida` 1–0: se deshace encogiendo, como en el dibujo a mano. `alfa` apaga la masa entera a la vez, sin que se vean las bolas de dentro. */
export function humo(T: Trazo, bolas: { x: number; y: number; r: number }[], color: string, sombra: string, vida: number, w = 0, alfa = 1): void {
  if (vida <= 0.02 || alfa <= 0.02) return; const g = T.g, k = clamp(vida) ** 0.6, vivas = bolas.filter((b) => b.r * k > 0.6), lw = clamp(w, 0.8 * T.esc, 3.2 * T.esc); if (!vivas.length) return;
  const masa = (mas: number, por = 1, dx = 0, dy = 0): Path2D => { const p = new Path2D(); for (const b of vivas) { const r = b.r * k; p.addPath(circulo(b.x + dx * r, b.y + dy * r, Math.max(0.1, r * por + mas))); } return p; };
  const lap = T.modo === 'lapiz'; g.globalAlpha = alfa; g.fillStyle = lap ? '#5b689a' : mezcla(sombra, '#1a1626', 0.45); g.fill(masa(lap ? 0.8 * T.esc : lw * 0.8)); g.fillStyle = lap ? '#fbfbf8' : sombra; g.fill(masa(0)); if (!lap) { g.fillStyle = color; g.fill(masa(0, 0.8, T.luz[0] * 0.2, T.luz[1] * 0.2)); } g.globalAlpha = 1;
}
/** Piedras que saltan; `s` son segundos desde el golpe. */
export function escombros(T: Trazo, V: Vista, p: V3, s: number, sm: number, color: string, n = 14, fuerza = 1, dir = 0): void {
  if (s < 0) return;
  for (let i = 0; i < n; i++) {
    const a = rnd(i, sm, 1) * TAU, v = (2 + rnd(i, sm, 2) * 4.5) * fuerza, vy = (3 + rnd(i, sm, 3) * 5.5) * fuerza, y = p[1] + vy * s - 6.2 * s * s; if (y < -0.1) continue;
    const q = V.p([p[0] + (Math.cos(a) * v * 0.7 + dir * v) * s, y, p[2] + Math.sin(a) * v * 0.6 * s]); if (q.z < 0.5) continue;
    const r = q.s * (0.05 + rnd(i, sm, 4) ** 2 * 0.24) * (0.7 + 0.3 * fuerza), gi = s * rnds(i, sm, 5) * 9, ps: P2[] = []; for (let j = 0; j < 7; j++) { const b = (j / 7) * TAU + gi, k = r * (0.65 + rnd(i, j, sm) * 0.5); ps.push([q.x + Math.cos(b) * k, q.y + Math.sin(b) * k * 0.85]); }
    T.pieza([poli(casco(ps))], color, clamp(r * 0.09, 0.8 * T.esc, 3 * T.esc), r * 0.5);
  }
}
/** Anillo de choque sobre el suelo o en vertical. */
export function onda(T: Trazo, V: Vista, p: V3, r: number, t: number, color: string, vertical = false): void {
  if (t <= 0 || t >= 1) return; const g = T.g, q = V.p(p); if (q.z < 0.4) return; const e = ease.out3(t) * r * q.s, inc = vertical ? 0.94 : clamp(Math.abs(V.cam.ojo[1] - p[1]) / Math.max(0.6, q.z), 0.08, 0.95);
  g.strokeStyle = T.modo === 'lapiz' ? '#5b689a' : color; for (const [k, w] of [[1, 0.11], [0.74, 0.05]] as const) { g.globalAlpha = (1 - t) * (vertical ? 0.6 : 0.85); g.lineWidth = Math.max(1, Math.min(e * w, 26 * T.esc) * (1 - t) + T.esc); g.stroke(elipse(q.x, q.y, e * k, e * k * inc)); } g.globalAlpha = 1;
}
/** Media luna de un tajo entre tres puntos de pantalla; `t` 0–1 avanza y se apaga. */
export function tajo(T: Trazo, a: P2, m: P2, b: P2, w: number, t: number, col: [string, string, string]): void {
  if (t <= 0 || t >= 1) return; const g = T.g, ini = clamp((t - 0.35) / 0.65), fin = clamp(t / 0.3), N = 22;
  const at = (u: number): P2 => { const v = 1 - u; return [v * v * a[0] + 2 * v * u * m[0] + u * u * b[0], v * v * a[1] + 2 * v * u * m[1] + u * u * b[1]]; };
  const banda = (k: number): Path2D => { const l: P2[] = [], r: P2[] = []; for (let i = 0; i <= N; i++) { const u = lerp(ini, fin, i / N), p = at(u), q = at(Math.min(1, u + 0.01)), d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d, ny = (q[0] - p[0]) / d, h = w * k * Math.sin(Math.PI * (i / N)) ** 0.8; l.push([p[0] + nx * h, p[1] + ny * h]); r.push([p[0] - nx * h * 0.25, p[1] - ny * h * 0.25]); } return poli([...l, ...r.reverse()]); };
  if (fin <= ini) return;
  if (T.modo === 'lapiz') { T.contorno([banda(0.9)], 1.2 * T.esc); g.fillStyle = '#ffffff'; g.fill(banda(0.9)); return; }
  g.globalAlpha = 0.5; g.fillStyle = col[2]; g.fill(banda(1.5)); g.globalAlpha = 0.95; g.fillStyle = col[1]; g.fill(banda(1)); g.fillStyle = '#ffffff'; g.fill(banda(0.5)); g.globalAlpha = 1;
}
export function esfera(T: Trazo, x: number, y: number, r: number, fase: number, col: [string, string, string]): void {
  if (r < 1) return; const g = T.g, k = 1 + 0.06 * Math.sin(fase * 1.3);
  if (T.modo === 'lapiz') { T.contorno([circulo(x, y, r * k)], 1.4 * T.esc); g.fillStyle = '#ffffff'; g.fill(circulo(x, y, r * k)); T.contorno([circulo(x, y, r * 0.55)], 0.9 * T.esc); return; }
  const q = g.createRadialGradient(x, y, r * 0.5, x, y, r * 2.6); q.addColorStop(0, col[1]); q.addColorStop(1, col[1] + '00'); g.globalAlpha = 0.6; g.fillStyle = q; g.fill(circulo(x, y, r * 2.6)); g.globalAlpha = 1;
  g.fillStyle = col[2]; g.fill(erizo(x, y, r * 1.45 * k, 0.72, 14, fase)); g.fillStyle = col[1]; g.fill(circulo(x, y, r * 1.02 * k)); g.fillStyle = '#ffffff'; g.fill(circulo(x, y, r * 0.68 * k));
  for (let i = 0; i < 3; i++) { const a = rnd(i, fase) * TAU; relampago(T, [x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7], [x + Math.cos(a + 0.7) * r * 1.9, y + Math.sin(a + 0.7) * r * 1.9], r * 0.05, fase * 5 + i, col, 0, 0.35); }
}
/** Rayo grueso de energía de `a` a `b` (pantalla). */
export function rayoEnergia(T: Trazo, a: P2, b: P2, wa: number, wb: number, fase: number, col: [string, string, string]): void {
  const g = T.g, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 3) return; const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d, nx = -uy, ny = ux, N = 20;
  const banda = (k: number, j: number, sm: number): Path2D => { const l: P2[] = [], r: P2[] = []; for (let i = 0; i <= N; i++) { const t = i / N, w = lerp(wa, wb, Math.min(1, t * 1.5) ** 0.7) * k, o1 = 1 + rnds(i, fase, sm) * j, o2 = 1 + rnds(i, fase, sm + 1) * j, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t); l.push([x + nx * w * o1, y + ny * w * o1]); r.push([x - nx * w * o2, y - ny * w * o2]); } return poli([...l, ...r.reverse()]); };
  if (T.modo === 'lapiz') { T.contorno([banda(1, 0.1, 1)], 1.6 * T.esc); g.fillStyle = '#ffffff'; g.fill(banda(1, 0.1, 1)); T.contorno([banda(0.5, 0.06, 5)], 1 * T.esc); return; }
  g.globalAlpha = 0.34; g.fillStyle = col[1]; g.fill(banda(1.7, 0.2, 9)); g.globalAlpha = 1; g.fillStyle = col[2]; g.fill(banda(1.18, 0.18, 1)); g.fillStyle = col[1]; g.fill(banda(0.92, 0.1, 5)); g.fillStyle = '#ffffff'; g.fill(banda(0.58, 0.08, 7));
  g.strokeStyle = col[1]; for (let i = 0; i < 7; i++) { const t = (rnd(i, 5) + fase * 0.11) % 1, l = 0.13 + rnd(i, 6) * 0.14, o = rnds(i, 7) * 0.5; g.lineWidth = Math.max(1, wb * 0.05); g.globalAlpha = 0.7; g.beginPath(); const w = lerp(wa, wb, t) * o; g.moveTo(lerp(a[0], b[0], t) + nx * w, lerp(a[1], b[1], t) + ny * w); g.lineTo(lerp(a[0], b[0], Math.min(1, t + l)) + nx * w, lerp(a[1], b[1], Math.min(1, t + l)) + ny * w); g.stroke(); } g.globalAlpha = 1;
}
/** Explosión: cúpula de luz que se vuelve humo. */
export function explosion(T: Trazo, x: number, y: number, r: number, t: number, fase: number, col: [string, string, string], suelo = true): void {
  if (t <= 0 || t >= 1) return; const g = T.g, lap = T.modo === 'lapiz', e = ease.out3(clamp(t * 1.35)), R = r * (0.25 + 0.95 * e), n = 15;
  const masa = (k: number, sm: number, sube = 0) => Array.from({ length: n }, (_, i) => { const a = suelo ? Math.PI + (i / (n - 1)) * Math.PI : (i / n) * TAU, d = R * k * (0.6 + 0.28 * rnd(i, sm)); return { x: x + Math.cos(a) * d * 1.12, y: y + Math.sin(a) * d - sube * R, r: R * k * (0.3 + 0.17 * rnd(i, sm, 2)) }; }).concat([{ x, y: y - (suelo ? R * k * 0.34 : 0) - sube * R, r: R * k * 0.68 }]);
  const f = clamp((t - 0.34) / 0.5);
  if (t < 0.5 && !lap) { g.globalAlpha = 0.5 * (1 - t * 2); g.fillStyle = col[0]; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + rnds(i, 3) * 0.2, w = 0.03 + rnd(i, 4) * 0.05; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a - w) * r * 3.4, y + Math.sin(a - w) * r * 3.4); g.lineTo(x + Math.cos(a + w) * r * 3.4, y + Math.sin(a + w) * r * 3.4); g.closePath(); g.fill(); } g.globalAlpha = 1; }
  const u = clamp((t - 0.66) / 0.34); humo(T, masa(1.12 + 0.1 * u, 1, f * 0.12 + u * 0.14), lap ? '#fff' : '#8d8087', '#5c5160', 1 - 0.2 * u, 3, (1 - u) ** 1.2); const fuego = 1 - f, nucleo = 1 - clamp(f * 1.4); humo(T, masa(0.98 * fuego ** 0.7, 4, f * 0.2), lap ? '#fff' : col[1], col[2], fuego > 0.04 ? 1 : 0, 2); humo(T, masa(0.72 * nucleo ** 0.7, 8, f * 0.24), lap ? '#fff' : '#ffffff', col[0], nucleo > 0.04 ? 1 : 0, 0);
  if (suelo && t < 0.7) { g.globalAlpha = 1 - t / 0.7; g.strokeStyle = lap ? '#5b689a' : '#ffffff'; g.lineWidth = Math.max(1, r * 0.05 * (1 - t)); g.stroke(elipse(x, y, R * 1.9, R * 0.34)); g.globalAlpha = 1; } void fase;
}

/** Partículas del ambiente sobre todo el cuadro. */
export function ambiente(T: Trazo, W: number, H: number, tipo: 'lluvia' | 'brasas' | 'nieve' | 'hojas' | 'chispa', fase: number, color: string): void {
  const g = T.g, n = tipo === 'lluvia' ? 90 : tipo === 'nieve' ? 70 : 34, lap = T.modo === 'lapiz';
  for (let i = 0; i < n; i++) {
    const v = 0.5 + rnd(i, 3) * 0.8, z = 0.4 + rnd(i, 4) * 0.9, m = (a: number, l: number) => ((a % l) + l) % l;
    if (tipo === 'lluvia') { const x = m(rnd(i, 1) * W * 1.2 - fase * 9 * v * T.esc, W * 1.2), y = m(rnd(i, 2) * H * 1.2 + fase * 74 * v * T.esc, H * 1.2) - H * 0.1, l = 54 * z * T.esc; g.strokeStyle = lap ? '#8f9ac2' : '#dfeaf2'; g.globalAlpha = 0.5; g.lineWidth = 1.5 * z * T.esc; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * 0.13, y + l); g.stroke(); }
    else if (tipo === 'nieve') { const x = m(rnd(i, 1) * W + Math.sin(fase * 0.05 + i) * 26 * T.esc - fase * 1.4 * T.esc, W), y = m(rnd(i, 2) * H + fase * 3.4 * v * T.esc, H); g.globalAlpha = 0.9; g.fillStyle = lap ? '#aeb8d8' : '#ffffff'; g.fill(circulo(x, y, 3.4 * z * T.esc)); }
    else if (tipo === 'hojas') { const x = m(rnd(i, 1) * W + fase * 7 * v * T.esc, W), y = m(rnd(i, 2) * H + fase * 2 * v * T.esc + Math.sin(fase * 0.1 + i) * 20 * T.esc, H), r = 6 * z * T.esc, a = fase * 0.15 * v + i; g.globalAlpha = 0.9; g.fillStyle = lap ? '#8f9ac2' : color; g.fill(elipse(x, y, r, r * 0.45 * Math.abs(Math.cos(a)) + 1, a)); }
    else { const x = m(rnd(i, 1) * W + Math.sin(fase * 0.08 + i * 2) * 30 * T.esc, W), y = m(rnd(i, 2) * H - fase * 5 * v * T.esc, H), r = 3 * z * T.esc * (0.6 + 0.4 * Math.sin(fase * 0.4 + i)); g.globalAlpha = 0.95; g.fillStyle = lap ? '#5b689a' : i % 3 ? color : '#fff6d8'; g.fill(circulo(x, y, r)); }
  }
  g.globalAlpha = 1;
}
