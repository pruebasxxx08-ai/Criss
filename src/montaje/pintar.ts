// Pinta un fotograma terminado: el plano, sus efectos, los retoques a mano, los textos y las franjas.
import { type Marca, type Plano, type Proyecto, type Tono, FPS } from '../nucleo/tipos';
import { golpeDe } from '../dibujo/escena';
import * as E from '../dibujo/efectos';
import { clamp, ease, lerp, noise1, rnds, smooth } from '../dibujo/mates';
import { Trazo } from '../dibujo/trazo';
import { pintarBoceto } from './bocetos';
import { TEXTO, TITULO, lineas, pintarCartel } from './cartel';
import { REMATE, type Tramo, paradaDe } from './linea';

type G = CanvasRenderingContext2D;
export interface Imagen { src: CanvasImageSource; w: number; h: number }
export interface OpPintar { limpio?: boolean; sinTrazos?: boolean }
export { TEXTO, TITULO };

/** Dibuja una imagen llenando el cuadro, con zoom y desplazamiento. */
function cubrir(g: G, W: number, H: number, im: Imagen, zoom = 1, dx = 0, dy = 0, giro = 0): void {
  const k = Math.max(W / im.w, H / im.h) * zoom, w = im.w * k, h = im.h * k, mx = Math.max(0, (w - W) / 2), my = Math.max(0, (h - H) / 2);
  g.save(); g.translate(W / 2 + clamp(dx * W, -mx, mx), H / 2 + clamp(dy * H, -my, my)); if (giro) g.rotate(giro); g.drawImage(im.src, -w / 2, -h / 2, w, h); g.restore();
}
/** Movimiento de cámara sobre una imagen quieta. */
function camaraDe(x: Plano, f: number): { z: number; dx: number; dy: number; giro: number } {
  const t = clamp(f / Math.max(1, x.dur - 1)), e = smooth(t), h = golpeDe(x), tg = f - h, c = x.camara; let z = 1.1, dx = 0, dy = 0, giro = 0;
  if (c === 'empuje') z = lerp(1.03, 1.2, e); else if (c === 'alejar') z = lerp(1.24, 1.04, ease.out(t)); else if (c === 'paneo_izq') { z = 1.14; dx = lerp(-0.06, 0.06, e); } else if (c === 'paneo_der') { z = 1.14; dx = lerp(0.06, -0.06, e); } else if (c === 'subir') { z = 1.14; dy = lerp(-0.06, 0.06, e); } else if (c === 'orbita') { z = lerp(1.1, 1.16, e); dx = lerp(-0.03, 0.03, e); giro = lerp(-0.012, 0.012, e); } else if (c === 'seguir') { z = 1.14; dx = Math.sin(f * 0.9) * 0.004; dy = Math.abs(Math.sin(f * 0.7)) * 0.01; } else if (c === 'fija') z = lerp(1.04, 1.07, e);
  // Un corte de menos de medio segundo entra de golpe y no para de acercarse.
  if (x.dur <= 14 && x.accion !== 'impacto') { const q = ease.out3(t), l = x.quien === 'A' ? 1 : -1; z = lerp(1.04, 1.24, q); dx = c === 'fija' ? 0 : lerp(0.075, -0.015, q) * l; dy = 0; giro = c === 'orbita' ? lerp(-0.05, 0.02, q) * l : 0; }
  if (x.accion === 'impacto') { const q = Math.floor(f / 2); return { z: 1.08 + 0.05 * (q % 2), dx: rnds(q, 11) * 0.014, dy: rnds(q, 12) * 0.014, giro: rnds(q, 13) * 0.012 }; }
  let a = c === 'temblor' || x.efectos.includes('temblor') ? 0.005 : 0.0008;
  if (h >= 0) { if (tg < 0 && tg > -5) z *= lerp(1, 0.985, (tg + 5) / 5); if (tg >= 0 && tg < 18) { a += 0.022 * Math.exp(-tg / 4.5); z *= 1 + 0.09 * Math.exp(-tg / 5); } }
  return { z, dx: dx + noise1(f * 0.9, 3) * a * 2, dy: dy + noise1(f * 0.9, 9) * a * 2, giro: giro + noise1(f * 0.8, 5) * a * 0.6 };
}
/** Primeros fotogramas de un corte rápido: la imagen entra corrida, como un trazo hecho a toda velocidad. */
function barrer(g: G, W: number, H: number, im: Imagen, c: { z: number; dx: number; dy: number; giro: number }, lado: number): void {
  cubrir(g, W, H, im, c.z + 0.1, c.dx, c.dy, c.giro); g.save(); for (let i = 1; i < 6; i++) { g.globalAlpha = 0.5 - i * 0.06; g.save(); g.translate(lado * i * W * 0.016, 0); cubrir(g, W, H, im, c.z + 0.1, c.dx, c.dy, c.giro); g.restore(); } g.restore();
}
/** Contraste extremo a dos tonos, como un fotograma de impacto pintado con tinta. */
function impactar(g: G, W: number, H: number, negativo: boolean): void {
  const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(W / 2)); c.height = Math.max(2, Math.round(H / 2)); const q = c.getContext('2d', { willReadFrequently: true })!; q.drawImage(g.canvas, 0, 0, c.width, c.height);
  const d = q.getImageData(0, 0, c.width, c.height), a = d.data; let s = 0, n = 0; for (let i = 0; i < a.length; i += 64) { s += a[i]! * 0.3 + a[i + 1]! * 0.59 + a[i + 2]! * 0.11; n++; }
  const m = clamp(s / Math.max(1, n) / 255, 0.28, 0.66) * 255;
  for (let i = 0; i < a.length; i += 4) { let v = clamp(((a[i]! * 0.3 + a[i + 1]! * 0.59 + a[i + 2]! * 0.11 - m) / 26) * 0.5 + 0.5) * 255; if (negativo) v = 255 - v; a[i] = v; a[i + 1] = v; a[i + 2] = v; }
  q.putImageData(d, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, W, H); g.restore();
}
/** Solo el trazo, como un dibujo a lápiz a medio hacer. */
function alLapiz(g: G, W: number, H: number, f: number): void {
  const c = document.createElement('canvas'), w = (c.width = Math.max(4, Math.round(W / 2))), h = (c.height = Math.max(4, Math.round(H / 2))), q = c.getContext('2d', { willReadFrequently: true })!; q.drawImage(g.canvas, 0, 0, w, h);
  const d = q.getImageData(0, 0, w, h), a = d.data, l = new Float32Array(w * h); for (let i = 0; i < l.length; i++) l[i] = a[i * 4]! * 0.3 + a[i * 4 + 1]! * 0.59 + a[i * 4 + 2]! * 0.11;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, r = x > w - 3 ? i : i + 2, b = y > h - 3 ? i : i + 2 * w, v = 250 - clamp((Math.abs(l[i]! - l[r]!) + Math.abs(l[i]! - l[b]!) - 9) * 4.2, 0, 226); a[i * 4] = v; a[i * 4 + 1] = v - 2; a[i * 4 + 2] = v - 7; }
  q.putImageData(d, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0, W, H); E.lineasFoco(new Trazo(g, 'color', Math.min(W, H * 1.25) / 1000, [-0.5, -0.86], '#26222e', f), W, H, W / 2, H * 0.48, Math.min(W, H) * 0.34, f, '#26222e', 1.15); g.restore();
}
/** Una cruz de luz que lo tapa todo. */
function chispa(g: G, W: number, H: number, f: number): void {
  const cx = W * (0.5 + rnds(f, 21) * 0.02), cy = H * (0.47 + rnds(f, 22) * 0.02), r = Math.min(W, H), punta = (an: number, largo: number, ancho: number) => { g.save(); g.translate(cx, cy); g.rotate(an); g.beginPath(); g.moveTo(-largo, 0); g.quadraticCurveTo(0, -ancho * 0.25, 0, -ancho); g.quadraticCurveTo(0, -ancho * 0.25, largo, 0); g.quadraticCurveTo(0, ancho * 0.25, 0, ancho); g.quadraticCurveTo(0, ancho * 0.25, -largo, 0); g.fill(); g.restore(); };
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(6,5,10,.94)'; g.fillRect(0, 0, W, H); const h = g.createRadialGradient(cx, cy, 0, cx, cy, r * 0.42); h.addColorStop(0, 'rgba(255,255,255,.95)'); h.addColorStop(0.12, 'rgba(255,255,255,.5)'); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffffff'; const q = f % 2 ? 1 : 0.82; punta(0, W * 0.62 * q, r * 0.05); punta(Math.PI / 2, H * 0.56 * q, r * 0.045); punta(0.7, r * 0.3, r * 0.03); punta(-0.8, r * 0.24, r * 0.03);
  for (let i = 0; i < 26; i++) { const a = rnds(i, f) * Math.PI, e = r * (0.24 + Math.abs(rnds(i, f, 2)) * 0.8), t = r * 0.0035 * (1 + Math.abs(rnds(i, 3)) * 2); g.save(); g.translate(cx + Math.cos(a) * e * 1.4, cy + Math.sin(a) * e); g.rotate(a); g.fillRect(0, -t / 2, r * 0.06, t); g.restore(); } g.restore();
}
/** El color de todo el plano: furia, recuerdo, noche o calma. */
function tonear(g: G, W: number, H: number, t: Tono): void {
  const capa = (m: GlobalCompositeOperation, c: string | CanvasGradient, a = 1) => { g.globalCompositeOperation = m; g.globalAlpha = a; g.fillStyle = c; g.fillRect(0, 0, W, H); }, halo = (de: string, a: string, r0: number) => { const h = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * r0, W / 2, H / 2, Math.hypot(W, H) / 2); h.addColorStop(0, de); h.addColorStop(1, a); return h; };
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  if (t === 'noche') { capa('multiply', '#93a6de', 0.8); capa('soft-light', '#12307c', 0.5); }
  if (t === 'rojo') { capa('saturation', '#777'); capa('overlay', '#8a8a8a', 0.55); capa('multiply', '#ff2417'); capa('source-over', halo('rgba(10,0,2,0)', 'rgba(10,0,2,.72)', 0.36)); }
  if (t === 'recuerdo') { capa('saturation', '#777', 0.94); capa('multiply', '#f0cf9d'); capa('screen', '#38240f', 0.6); capa('source-over', halo('rgba(243,225,190,0)', 'rgba(243,225,190,.92)', 0.4)); }
  if (t === 'dorado') { capa('soft-light', '#ffae3d', 0.72); capa('multiply', '#ffeccb', 0.7); const h = g.createLinearGradient(0, 0, W * 0.35, H); h.addColorStop(0, 'rgba(255,214,140,.42)'); h.addColorStop(0.6, 'rgba(255,190,110,0)'); capa('screen', h); }
  g.restore();
}
function marcar(g: G, W: number, H: number, m: Marca, f = 0): void {
  if (m === 'impacto' || m === 'negativo') { impactar(g, W, H, m === 'negativo'); return; }
  if (m === 'lapiz') alLapiz(g, W, H, f); if (m === 'cruz') chispa(g, W, H, f);
  if (m === 'negro') { g.fillStyle = '#050507'; g.fillRect(0, 0, W, H); }
  if (m === 'blanco') { g.fillStyle = 'rgba(255,255,255,.93)'; g.fillRect(0, 0, W, H); }
  if (m === 'rojo') { g.save(); g.globalCompositeOperation = 'saturation'; g.fillStyle = '#777'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ff2a1f'; g.fillRect(0, 0, W, H); g.restore(); }
}

/** Efectos dibujados encima de una imagen quieta para que no parezca una foto. */
function efectosSobre(g: G, W: number, H: number, p: Proyecto, x: Plano, f: number): void {
  const esc = Math.min(W, H * 1.25) / 1000, T = new Trazo(g, 'color', esc, [-0.5, -0.86], '#14121c', Math.floor(f / 3)), l = p.luchadores?.[x.quien === 'A' ? 0 : 1], col = E.coloresDe(l?.aspecto.elemento ?? 'energia', l?.aspecto.aura ?? '#ffffff');
  const h = golpeDe(x), tg = f - h, ef = x.efectos, cx = W / 2, cy = H * 0.46, r = Math.min(W, H), sen = x.quien === 'A' ? 1 : -1;
  if (ef.includes('velocidad') && (h < 0 || tg < 3)) { g.save(); g.globalAlpha = 0.55; E.lineasVelocidad(T, W, H, x.accion === 'gancho' || x.accion === 'caida' ? -Math.PI / 2 : 0, Math.floor(f / 2), col, false, 0.6); g.restore(); }
  if (ef.includes('foco') && (h < 0 || (tg > -4 && tg < 10))) E.lineasFoco(T, W, H, cx, cy, r * 0.5, Math.floor(f / 2), '#16131f', 0.75);
  if (h >= 0 && tg >= 0) {
    if (ef.includes('onda') && tg < 16) { g.save(); g.globalAlpha = 1 - tg / 16; g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(2, r * 0.02 * (1 - tg / 18)); g.beginPath(); g.ellipse(cx, cy + r * 0.1, r * (0.12 + tg * 0.06), r * (0.12 + tg * 0.06) * 0.42, 0, 0, Math.PI * 2); g.stroke(); g.restore(); }
    if ((ef.includes('impacto') || ef.includes('chispas')) && tg < 9) { if (ef.includes('impacto')) E.impacto(T, cx + sen * r * 0.05, cy, r * 0.24, tg / 8, Math.floor(tg / 2) + 3, col, sen > 0 ? 0 : Math.PI); E.chispas(T, cx, cy, r * 0.6, tg / 14, 5, col, 22); }
    if (ef.includes('polvo') && tg < 30) { const q = tg / 30, bolas = Array.from({ length: 11 }, (_, i) => { const u = i / 10 - 0.5; return { x: cx + u * W * (0.35 + 0.95 * ease.out3(q)), y: H * (1.02 - 0.05 * Math.sin(q * 3 + i)), r: r * (0.05 + 0.11 * Math.abs(rnds(i, 4))) * (0.5 + q) }; }); E.humo(T, bolas, '#d9cfc4', '#a99d95', 0.85 * (1 - q)); }
  }
  if (ef.includes('lluvia')) E.ambiente(T, W, H, 'lluvia', f, '#dfeaf2'); if (ef.includes('brasas')) E.ambiente(T, W, H, 'brasas', f, '#ff9a3c');
}

/** Un trazo a mano, con puntos guardados de 0 a 1 para que valga en cualquier tamaño. */
export function trazar(g: G, W: number, H: number, t: { color: string; grosor: number; puntos: number[] }): void {
  const q = t.puntos; g.save(); g.strokeStyle = t.color; g.fillStyle = t.color; g.lineWidth = Math.max(1, t.grosor * W); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
  if (q.length === 2) { g.arc(q[0]! * W, q[1]! * H, (t.grosor * W) / 2, 0, Math.PI * 2); g.fill(); } else { g.moveTo(q[0]! * W, q[1]! * H); for (let i = 2; i < q.length - 2; i += 2) g.quadraticCurveTo(q[i]! * W, q[i + 1]! * H, ((q[i]! + q[i + 2]!) / 2) * W, ((q[i + 1]! + q[i + 3]!) / 2) * H); g.lineTo(q[q.length - 2]! * W, q[q.length - 1]! * H); g.stroke(); }
  g.restore();
}

// ---------- textos ----------
const contorno = (g: G, t: string, x: number, y: number, borde: string, relleno: string, an: number) => { g.lineJoin = 'round'; g.miterLimit = 2; g.strokeStyle = borde; g.lineWidth = an; g.strokeText(t, x, y); g.fillStyle = relleno; g.fillText(t, x, y); };
function subtitulo(g: G, W: number, H: number, t: string, color: string, base: number): void {
  const s = Math.round(W < H ? W * 0.052 : Math.min(W * 0.036, H * 0.058)); g.font = `700 ${s}px ${TEXTO}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const l = lineas(g, t, W * 0.86); l.forEach((q, i) => contorno(g, q, W / 2, base - (l.length - 1 - i) * s * 1.28, '#15121c', color, s * 0.24));
}
/** Sonido escrito: entra de golpe, tiembla y se va. */
function onomatopeya(g: G, W: number, H: number, x: Plano, f: number, color: string): void {
  const h = golpeDe(x), a = x.accion === 'rafaga' ? Math.max(4, Math.round(h * 0.3)) : x.accion === 'carga' ? Math.max(4, h - 14) : h >= 0 ? h + (x.efectos.includes('remate') ? paradaDe(x) : 0) : Math.round(x.dur * 0.3), k = f - a, vida = x.accion === 'rafaga' || x.accion === 'carga' ? 26 : 17; if (k < 0 || k > vida || !x.onoma) return;
  const e = k < 3 ? lerp(1.6, 1, ease.out((k + 1) / 3)) : 1 + 0.006 * k, op = k > vida - 5 ? (vida - k) / 5 : 1, lado = x.quien === 'A' ? 1 : -1, tope = W * (W < H ? 0.82 : 0.56);
  let s = Math.min(H * 0.22, W * 0.16); g.save(); g.font = `400 ${Math.round(s)}px ${TITULO}`; const w0 = g.measureText(x.onoma).width; if (w0 > tope) s *= tope / w0; s *= e; g.font = `400 ${Math.round(s)}px ${TITULO}`;
  // Se inclina y se corre hacia quien pega, pero nunca se sale del cuadro.
  const medio = g.measureText(x.onoma).width / 2 + s * 0.42, cx = medio * 2 > W * 0.98 ? W / 2 : clamp(W * (0.5 + lado * 0.17), medio, W - medio);
  // De cerca va abajo, para no tapar las caras.
  const abajo = (x.accion === 'carga' || ['medio', 'primer', 'detalle', 'hombro'].includes(x.encuadre)) && !x.dialogo && x.accion !== 'tecnica' && x.accion !== 'presentacion';
  g.globalAlpha = clamp(op); g.translate(cx + rnds(Math.floor(f / 2), 1) * W * 0.004, H * (abajo ? 0.77 : 0.25) + rnds(Math.floor(f / 2), 2) * H * 0.006); g.rotate(-0.09 * lado); g.transform(1, 0, -0.16 * lado, 1, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.strokeStyle = '#15121c'; g.lineWidth = s * 0.3; g.strokeText(x.onoma, s * 0.03, s * 0.05); contorno(g, x.onoma, 0, 0, '#ffffff', color, s * 0.14); g.restore();
}
/** Banda con el nombre: entra de lado, se queda y sale. */
function rotulo(g: G, W: number, H: number, f: number, dur: number, grande: string, chico: string, color: string, derecha: boolean, y: number): void {
  const q = f < 7 ? ease.out5(clamp(f / 7)) : f > dur - 6 ? 1 - ease.in3(clamp((f - dur + 6) / 6)) : 1; if (q <= 0) return;
  let s = Math.min(W * 0.062, H * 0.11); if (W < H) s = W * 0.088; g.save(); g.font = `400 ${s}px ${TITULO}`; let w = g.measureText(grande).width; const max = W * 0.8; if (w > max) { s *= max / w; g.font = `400 ${s}px ${TITULO}`; w = max; } const cs = Math.max(s * 0.38, H * 0.024); g.font = `700 ${cs}px ${TEXTO}`; const cw = chico ? g.measureText(chico).width : 0, an = Math.max(w, cw) + s * 1.3, al = s * (chico ? 2 : 1.5);
  const x = derecha ? lerp(W + an * 0.1, W - an, q) : lerp(-an * 1.1, 0, q); g.translate(x, y); const i = s * 0.45;
  g.fillStyle = color; g.beginPath(); if (derecha) { g.moveTo(i, 0); g.lineTo(an + 9, 0); g.lineTo(an + 9, al); g.lineTo(-i * 0.4, al); } else { g.moveTo(-9, 0); g.lineTo(an + i * 0.4, 0); g.lineTo(an - i, al); g.lineTo(-9, al); } g.closePath(); g.fill();
  g.textBaseline = 'alphabetic'; g.textAlign = derecha ? 'right' : 'left'; const tx = derecha ? an - s * 0.45 : s * 0.45; g.fillStyle = tinta(color); g.font = `400 ${s}px ${TITULO}`; g.fillText(grande, tx, s * 1.08); if (chico) { g.font = `700 ${cs}px ${TEXTO}`; g.fillText(chico, tx, s * 1.08 + cs * 1.45); } g.restore();
}
/** Negro o blanco, lo que mejor se lea sobre un color. */
export function tinta(c: string): string { const n = parseInt(c.slice(1), 16), l = (((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255; return l > 0.55 ? '#15121c' : '#ffffff'; }
function titulo(g: G, W: number, H: number, f: number, t: string, a: string, b: string): void {
  const q = f < 8 ? 0 : f < 14 ? ease.out3((f - 8) / 6) : f > 52 ? 1 - ease.in((f - 52) / 8) : 1; if (q <= 0 || f > 60) return;
  let s = Math.min(W * 0.085, H * 0.17); if (W < H) s = W * 0.13; g.save(); g.globalAlpha = clamp(q); g.font = `400 ${s}px ${TITULO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; let l = lineas(g, t, W * 0.86, 9); const k = lerp(1.12, 1, clamp(q));
  // La letra se encoge hasta que el título cabe entero.
  for (let i = 0; i < 12 && (l.length > 3 || l.some((x) => g.measureText(x).width > W * 0.88)); i++) { s *= 0.92; g.font = `400 ${s}px ${TITULO}`; l = lineas(g, t, W * 0.86, 9); }
  g.translate(W / 2, H * 0.42); g.scale(k, k); l.forEach((x, i) => { const y = (i - (l.length - 1) / 2) * s * 1.12; g.lineJoin = 'round'; g.strokeStyle = i % 2 ? b : a; g.lineWidth = s * 0.34; g.strokeText(x, s * 0.05, y + s * 0.06); contorno(g, x, 0, y, '#15121c', '#ffffff', s * 0.18); }); g.restore();
}

/** Dibuja el fotograma `f` del plano. `im` es el clip o la imagen; sin ella se usa el boceto. */
export function pintar(g: G, W: number, H: number, p: Proyecto, t: Tramo, f: number, im: Imagen | null, op: OpPintar = {}): void {
  const x = t.plano, m = p.montaje, marca = x.marcas[f], h = golpeDe(x); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#0f0d14'; g.fillRect(0, 0, W, H);
  if (x.accion === 'cartel') { pintarCartel(g, W, H, x, f); if (marca) marcar(g, W, H, marca, f); if (!op.sinTrazos) for (const q of x.trazos[f] ?? []) trazar(g, W, H, q); g.restore(); return; }
  const tanda = x.efectos.includes('remate') && h >= 0 && f >= h && f - h < paradaDe(x) ? REMATE[f - h]! : null;
  if (im && t.fuente === 'video') cubrir(g, W, H, im);
  else if (im && t.fuente === 'imagen') { const paso = FPS / m.cadencia, c = camaraDe(x, f); if (x.dur <= 14 && f < 2 && x.accion !== 'impacto' && x.camara !== 'fija') barrer(g, W, H, im, c, x.quien === 'A' ? 1 : -1); else cubrir(g, W, H, im, c.z, c.dx, c.dy, c.giro); if (x.accion !== 'impacto') efectosSobre(g, W, H, p, x, Math.floor(f / paso) * paso); }
  else {
    // En doses o en treses, pero el golpe cae siempre en su fotograma exacto.
    const paso = FPS / m.cadencia, d = h >= 0 && f >= h ? h + Math.floor((f - h) / paso) * paso : h >= 0 ? Math.max(0, h - Math.ceil((h - f) / paso) * paso) : Math.floor(f / paso) * paso;
    pintarBoceto(g, W, H, p, x, d, 'color', !marca && !tanda && h >= 0 && x.efectos.includes('impacto') && f - h >= 1 && f - h < 3 ? (f - h === 1 ? 'claro' : 'oscuro') : null);
  }
  // Al dibujo de impacto se le da la vuelta cada tres fotogramas; en los demás planos, el golpe pasa por blanco y negro.
  if (im && x.accion === 'impacto' && !marca && f % 6 > 2) { g.save(); g.globalCompositeOperation = 'difference'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.restore(); }
  if (im && h >= 0 && t.fuente === 'video' && !marca && !tanda && x.efectos.includes('impacto') && f - h >= 0 && f - h < 3) impactar(g, W, H, f - h === 2);
  if (im && h >= 0 && t.fuente === 'imagen' && !marca && !tanda && x.accion !== 'impacto') { if (x.efectos.includes('impacto') && f - h >= 1 && f - h < 3) impactar(g, W, H, f - h === 2); if (x.efectos.includes('destello') && f - h >= 0 && f - h < 5) { g.globalAlpha = 0.85 * (1 - (f - h) / 5); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; } }
  if (im && t.fuente === 'imagen' && x.efectos.includes('negativo') && h >= 0 && f - h >= 0 && f - h < 3 && !marca && !tanda) impactar(g, W, H, true);
  if (x.tono && !tanda && marca !== 'blanco' && marca !== 'cruz') tonear(g, W, H, x.tono);
  if (tanda && !marca) marcar(g, W, H, tanda, f);
  if (marca) marcar(g, W, H, marca, f);
  // Antes de un cartel, la imagen se apaga.
  if (p.planos[t.i + 1]?.accion === 'cartel') { const n = Math.min(16, x.dur / 3), q = (f - (x.dur - 1 - n)) / n; if (q > 0) { g.globalAlpha = clamp(q); g.fillStyle = '#050507'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; } }
  if (!op.sinTrazos) for (const q of x.trazos[f] ?? []) trazar(g, W, H, q);
  if (!op.limpio) {
    const [A, B] = p.luchadores ?? [], ca = A?.aspecto.aura ?? '#4fc3ff', cb = B?.aspecto.aura ?? '#ff7a3a', q = x.quien === 'A' ? A : B, cq = x.quien === 'A' ? ca : cb, fr = m.franjas && W > H ? H * 0.115 : 0;
    if (m.onomatopeyas) onomatopeya(g, W, H, x, f, cq);
    if (fr) { g.fillStyle = '#000'; g.fillRect(0, 0, W, fr); g.fillRect(0, H - fr, W, fr); }
    if (m.rotulos) {
      if (t.i === 0 && p.titulo) titulo(g, W, H, f, p.titulo, ca, cb);
      if (x.accion === 'presentacion' && q) rotulo(g, W, H, f - 10, Math.max(20, x.dur - 12), q.nombre, q.apodo, cq, x.quien === 'B', H * (W < H ? 0.7 : 0.66));
      if (x.accion === 'tecnica' && !tanda) rotulo(g, W, H, f - Math.max(3, h - 26), 34, x.titulo, '', cq, x.quien === 'B', H * 0.62);
    }
    if (m.subtitulos && x.dialogo && f > 3 && f < x.dur - 2) subtitulo(g, W, H, x.dialogo.texto, x.dialogo.quien === 'A' ? claro(ca) : x.dialogo.quien === 'B' ? claro(cb) : '#ffffff', H - Math.max(fr * 0.42, H * (W < H ? 0.16 : 0.07)));
  }
  g.restore();
}
const claro = (c: string): string => { const n = parseInt(c.slice(1), 16), m = (v: number) => Math.round(v + (255 - v) * 0.62).toString(16).padStart(2, '0'); return `#${m((n >> 16) & 255)}${m((n >> 8) & 255)}${m(n & 255)}`; };
