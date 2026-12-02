// Personajes en vóxeles "estilo capas 3D": pelo con volumen y flequillo sobre los ojos, ropa holgada,
// botas gruesas, cadenas, gorros y audífonos de verdad. Cada vóxel = 1 píxel de skin (1/16 de bloque).
// Las skins PNG del usuario (primo y los 4 chiquitos) se convierten igual: capa base + segunda capa en 3D.
import * as THREE from 'three';

const S = 1 / 16;
// cada parte con su desplazamiento de profundidad: donde dos piezas se tocan siempre gana la misma (sin parpadeo)
const _mats = {};
export const VMAT = (n = 0) => (_mats[n] ||= new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: n > 0, polygonOffsetFactor: -n, polygonOffsetUnits: -4 * n }));
export const OFFSET = { head: 4, body: 0, armR: 3, armL: 3, legR: 1, legL: 2 };

function hash(i, j, k, s = 0) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(k | 0, 1440662683) ^ Math.imul((s | 0) + 7, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const hex = (c) => (typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : c);

// caras de un cubo: normal, eje u, eje v (u × v = normal)
const FACES = [
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
];

export class Vox {
  constructor(seed = 1) { this.m = new Map(); this.seed = seed; }
  key(i, j, k) { return ((i + 128) * 256 + (j + 128)) * 256 + (k + 128); }
  set(i, j, k, c) { if (c == null) return; this.m.set(this.key(i, j, k), [i, j, k, hex(c)]); }
  has(i, j, k) { return this.m.has(this.key(i, j, k)); }
  filter(fn) { for (const [key, [i, j, k]] of this.m) if (!fn(i, j, k)) this.m.delete(key); return this; }
  // caja sólida pintada cara por cara como una skin: fn(cara, u, v, ancho, alto)
  box(x0, x1, y0, y1, z0, z1, fn) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    for (let i = x0; i < x1; i++) for (let j = y0; j < y1; j++) for (let k = z0; k < z1; k++) {
      let c;
      if (k === z1 - 1) c = fn('front', i - x0, y1 - 1 - j, w, h);
      else if (k === z0) c = fn('back', x1 - 1 - i, y1 - 1 - j, w, h);
      else if (j === y1 - 1) c = fn('top', i - x0, k - z0, w, d);
      else if (j === y0) c = fn('bottom', i - x0, z1 - 1 - k, w, d);
      else if (i === x0) c = fn('right', k - z0, y1 - 1 - j, d, h);
      else if (i === x1 - 1) c = fn('left', z1 - 1 - k, y1 - 1 - j, d, h);
      else c = 0x111111;
      this.set(i, j, k, c ?? 0x222222);
    }
  }
  // segunda capa: un vóxel afuera de cada cara (sin esquinas, como el mod de capas 3D)
  shell(x0, x1, y0, y1, z0, z1, fn) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    for (let i = x0; i < x1; i++) for (let j = y0; j < y1; j++) {
      this.set(i, j, z1, fn('front', i - x0, y1 - 1 - j, w, h)); this.set(i, j, z0 - 1, fn('back', x1 - 1 - i, y1 - 1 - j, w, h));
    }
    for (let k = z0; k < z1; k++) for (let j = y0; j < y1; j++) {
      this.set(x0 - 1, j, k, fn('right', k - z0, y1 - 1 - j, d, h)); this.set(x1, j, k, fn('left', z1 - 1 - k, y1 - 1 - j, d, h));
    }
    for (let i = x0; i < x1; i++) for (let k = z0; k < z1; k++) {
      this.set(i, y1, k, fn('top', i - x0, k - z0, w, d)); this.set(i, y0 - 1, k, fn('bottom', i - x0, z1 - 1 - k, w, d));
    }
  }
  // tubo (ropa holgada) alrededor de [x0,x1)×[z0,z1) a distancia L, filas j0..j1: fn(i, j, k, lado)
  tube(x0, x1, z0, z1, j0, j1, fn, L = 1) {
    for (let j = Math.min(j0, j1); j <= Math.max(j0, j1); j++)
      for (let i = x0 - L; i < x1 + L; i++) for (let k = z0 - L; k < z1 + L; k++) {
        const ex = i === x0 - L || i === x1 + L - 1, ez = k === z0 - L || k === z1 + L - 1;
        if (!ex && !ez) continue;
        const side = k === z1 + L - 1 ? 'front' : k === z0 - L ? 'back' : i === x0 - L ? 'right' : 'left';
        this.set(i, j, k, fn(i, j, k, side));
      }
  }
  geometry() {
    const pos = [], nor = [], col = []; const c = new THREE.Color();
    for (const [i, j, k, hx] of this.m.values()) {
      c.setHex(hx); const f = 0.9 + 0.14 * hash(i, j, k, this.seed);
      for (const [n, u, v] of FACES) {
        if (this.has(i + n[0], j + n[1], k + n[2])) continue;
        const o = [i + Math.max(n[0], 0), j + Math.max(n[1], 0), k + Math.max(n[2], 0)];
        const p = (a, b) => [(o[0] + u[0] * a + v[0] * b) * S, (o[1] + u[1] * a + v[1] * b) * S, (o[2] + u[2] * a + v[2] * b) * S];
        for (const pt of [p(0, 0), p(1, 0), p(1, 1), p(0, 0), p(1, 1), p(0, 1)]) { pos.push(...pt); nor.push(...n); col.push(c.r * f, c.g * f, c.b * f); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
}

// ---------- ayudas de diseño ----------
// dibujo con letras: filas de texto, cada letra es un color de la paleta ('.' = nada)
const A = (rows, pal) => (u, v) => { const ch = rows[v]?.[u]; return ch && ch !== '.' ? pal[ch] : null; };
// pintor por caras; en 'side' la u va de atrás (0) hacia adelante en los dos lados
function P(spec) {
  return (face, u, v, w, h) => {
    let s = spec[face], uu = u;
    if (s === undefined && (face === 'right' || face === 'left')) { s = spec.side; if (face === 'left') uu = w - 1 - u; }
    if (s === undefined) s = spec.all;
    return typeof s === 'function' ? s(uu, v, face) : s;
  };
}
const HEAD = [-4, 4, 0, 8, -4, 4], BODY = [-4, 4, -6, 6, -2, 2], ARM = [-2, 2, -10, 2, -2, 2], LEG = [-2, 2, -12, 0, -2, 2];
const cl = (x, a, b) => Math.max(a, Math.min(b, x));

// pelo con volumen alrededor de la cabeza [-W,W)×[0,8)×[-4,4)
function hairBlob(V, o) {
  const W = o.W || 4, fr = o.frontRows ?? 3, down = o.down ?? 2;
  const col = o.color || ((i, j, k) => { const s = hash(i, 0, k, 77 + (o.seed || 0)); return s < 0.22 ? o.c2 : s > 0.92 && o.c3 ? o.c3 : o.c1; });
  for (let i = -W - 5; i < W + 5; i++) for (let j = -down - 1; j < 14; j++) for (let k = -10; k < 8; k++) {
    if (i >= -W && i < W && j >= 0 && j < 8 && k >= -4 && k < 4) continue;
    const cx = i + 0.5, cy = j + 0.5, cz = k + 0.5;
    const ex = Math.max(-W - cx, cx - W, 0), ez = Math.max(-4 - cz, cz - 4, 0); let ey = Math.max(-cy, cy - 8, 0);
    let R;
    if (cz > 4) { if (cy < 8 - fr || !o.front) continue; R = o.front; }
    else if (cy < 0) { if (cy < -down || cz > (o.downZ ?? 1.5)) continue; ey = 0; R = (cz < -4 ? o.back : o.side) - 0.3; }
    else if (cy > 8) { if (!o.top) continue; R = o.top; }
    else if (cz < -4) R = o.back; else R = o.side;
    R += (hash(i, j, k, o.seed || 3) - 0.5) * (o.rough ?? 0.9);
    const d = Math.hypot(ex, ey, ez);
    if (d > 0 && d <= R) V.set(i, j, k, col(i, j, k));
  }
}
// altura del pelo/gorro en la columna (i,k)
const topAt = (V, i, k, from = 16) => { for (let j = from; j > -4; j--) if (V.has(i, j, k)) return j; return 7; };
// pegar vóxeles sobre la superficie lateral del pelo (pasadores)
function clip(V, pts, side = -1) {
  for (const [j, k, c] of pts) {
    let i = side < 0 ? -14 : 13;
    while (!V.has(i, j, k) && Math.abs(i) < 15 && (side < 0 ? i < 0 : i > 0)) i -= side;
    V.set(i + side, j, k, c);
  }
}
// pelo largo de la espalda y mechones al frente (en el cuerpo, coordenadas desde los pies)
function longHair(o) {
  const V = new Vox(o.seed || 5); const z = o.out || 0;
  const col = (i, k) => { const s = hash(i, 0, k, 91); return s < 0.25 ? o.c2 : s > 0.9 && o.c3 ? o.c3 : o.c1; };
  for (let i = -5; i < 5; i++) {
    const bot = o.bottom + Math.floor(hash(i, 1, 0, 3) * 3) + (Math.abs(i + 0.5) > 3.5 ? 2 : 0);
    for (let j = bot; j < 25; j++) {
      const wave = ((j + i) >> 2) & 1;
      V.set(i, j, -3 - z, col(i, -3)); if (Math.abs(i + 0.5) < 4 || wave) V.set(i, j, -4 - z, col(i, -4));
      if (j > 18 && Math.abs(i + 0.5) < 3 && hash(i, j, 5, 1) > 0.4) V.set(i, j, -5 - z, col(i, -5));
    }
  }
  if (o.front) for (const sx of [-1, 1]) {
    for (const i of sx < 0 ? [-4, -3] : [2, 3]) {
      const bot = o.frontBottom + Math.floor(hash(i, 2, 0, 4) * 3) + (i === -3 || i === 2 ? 1 : 0);
      for (let j = bot; j < 25; j++) { V.set(i, j, 2 + z, col(i, 2)); if (j > 20) V.set(i, j, 3 + z, col(i, 3)); }
    }
  }
  return V;
}
const E = (to, vox, pos = [0, 0, 0], key, list) => ({ to, vox, pos, key, list });

// cabeza estándar: base con cara + flequillo (capa 1) + volumen de pelo
function stdHead(o) {
  const V = new Vox(o.seed || 1);
  const hair = o.pal.H;
  V.box(...HEAD, P({ front: A(o.face, o.pal), side: o.side || ((u, v) => (u >= 6 && v >= 6 ? o.pal.s : hair)), all: hair, bottom: o.pal.s }));
  if (o.blob) hairBlob(V, { c1: o.pal.H, c2: o.pal.h, c3: o.pal.x3, ...o.blob });
  if (o.bangs) { const f = A(o.bangs, o.pal); for (let u = 0; u < 8; u++) for (let v = 0; v < 8; v++) { const c = f(u, v); if (c != null) V.set(-4 + u, 7 - v, 4, c); } }
  return V;
}
// pieza con caja base + tubos de ropa: tubes = [[j0, j1, fn(i,j,k,lado), L]]
function stdPart(box, spec, tubes = [], seed = 1) {
  const V = new Vox(seed); V.box(...box, P(spec));
  for (const [j0, j1, fn, L] of tubes) V.tube(box[0], box[1], box[4], box[5], j0, j1, fn, L || 1);
  return V;
}
// filas: body v = 5 - j, brazo v = 1 - j, pierna v = -1 - j
const bv = (j) => 5 - j, av = (j) => 1 - j, lv = (j) => -1 - j;
const artAt = (f, i, x0, w, v) => f(cl(i - x0, 0, w - 1), v);

// =============================== MELISA ===============================
// Igualita a su foto: pelo negro enorme y ondulado con flequillo hasta los ojos, ojos grises mirando al frente,
// pasadores (aro y cruz), gargantilla, collar de cruz, mangas acampanadas a rayas con aro, dos cinturones con
// hebilla, ombligo al aire, falda tableada con cadenas, muslos al aire, medias con correa y cruz, botas gruesas.
// Los accesorios finos van en vóxeles de medio tamaño (coordenadas h = 2 × vóxel, extra con scale 0.5).
function hRing(V, hx, hy, hz, n, c, c2) { // aro cuadrado hueco n×n, esquina inferior izquierda en (hx, hy)
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (!a || !b || a === n - 1 || b === n - 1) V.set(hx + a, hy + b, hz, (a + b) % 3 === 0 && c2 ? c2 : c);
}
function hCross(V, hx, hy, hz, h, c, c2) { // cruz: palo de h desde hy hacia arriba, brazos en la segunda fila desde arriba
  for (let b = 0; b < h; b++) V.set(hx, hy + b, hz, c);
  V.set(hx - 1, hy + h - 2, hz, c); V.set(hx + 1, hy + h - 2, hz, c); if (c2) V.set(hx, hy + h - 2, hz, c2);
}
function hChain(V, pts, c1, c2) { // eslabones: aro de frente / eslabón de canto, uno por vóxel de recorrido
  let n = 0;
  for (let s = 0; s < pts.length - 1; s++) {
    const a = pts[s], b = pts[s + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const steps = Math.max(1, Math.round(len));
    for (let t = 0; t < steps; t++, n++) {
      const f = t / steps, hx = Math.round((a[0] + (b[0] - a[0]) * f) * 2), hy = Math.round((a[1] + (b[1] - a[1]) * f) * 2), hz = Math.round((a[2] + (b[2] - a[2]) * f) * 2);
      if (n % 2 === 0) { for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) if (p || q) V.set(hx + p, hy + q, hz, c1); }
      else for (const q of [-1, 0, 1]) V.set(hx, hy + q, hz, c2);
    }
  }
}
const frontK = (V, i0, i1, j0, j1) => { let m = -99; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = 12; k > -12; k--) if (V.has(i, j, k)) { m = Math.max(m, k); break; } return m; };

function melisa() {
  const p = { H: 0x131016, h: 0x221e27, x3: 0x302b36, s: 0xf1e3e7, S: 0xdccbd0, d: 0x121015, e: 0x6c6876,
    k: 0x131115, K: 0x1d1a20, C: 0x0a090b, B: 0x26232a, G: 0x34303a, P: 0x121014, p: 0x2a272e,
    g: 0x9a96a2, w: 0xd8d6de, m: 0x6c6874 };
  const SG = 0x46424e, SK = 0x141216, stripe = (j) => (j & 1 ? SG : SK);

  // ---- cabeza: cara de la foto + flequillo grueso + melena enorme con dos copetes arriba ----
  const head = stdHead({ pal: p, seed: 11,
    face: ['HHHHHHHH', 'HHHHHHHH', 'HHhHHHhH', 'hHHHHhHH', 'HddssddH', 'HeesseeH', 'ssssssss', 'SssssssS'],
    bangs: ['HHHhHHHH', 'HhHHHHhH', 'HHHHhHHH', 'HHhHHHHh', 'H..HH..H', 'H......H', 'h......H', '.......H'],
    blob: { top: 3.6, side: 3.4, back: 3.9, front: 1.3, frontRows: 4, rough: 1.6, down: 4, downZ: -2.5, seed: 2 } });
  for (const [cx, cy, cz, r] of [[-5.6, 11.6, -0.6, 2.3], [5.2, 11.9, -0.8, 2.2]]) // copetes de las esquinas
    for (let i = -10; i < 10; i++) for (let j = 8; j < 16; j++) for (let k = -6; k < 4; k++)
      if (Math.hypot(i + 0.5 - cx, j + 0.5 - cy, k + 0.5 - cz) < r + (hash(i, j, k, 31) - 0.5) * 0.9) head.set(i, j, k, hash(i, j, k, 32) < 0.25 ? p.h : p.H);
  let maxJ = 0; for (const [, j] of head.m.values()) maxJ = Math.max(maxJ, j);
  // pasadores del lado derecho de ella (izquierda de la pantalla): aro cuadrado y cruz, sobre el pelo de enfrente
  const clips = new Vox(15);
  const kc = frontK(head, -7, -4, 8, 10) + 1;
  hRing(clips, -13, 17, kc * 2, 4, p.g, p.w);
  hCross(clips, -8, 16, kc * 2, 5, p.g, p.w);

  // ---- cuerpo ----
  const front = A(['kkCCCCkk', 'kksssskk', 'kkksskkk', 'kKkkkkKk', 'kkkkkkkk', 'kkKkkKkk', 'BBBBBBBB', 'ssssssss', 'BBBBBBBB', 'PpPpPpPp', 'pPpPpPpP', 'PpPpPpPp'], p);
  const row = (v, u) => (v <= 5 ? p.k : v === 6 || v === 8 ? p.B : v === 7 ? p.s : (u + v) & 1 ? p.p : p.P);
  const pleat = (i, j, k) => ((i + k + (j < -5 ? 1 : 0)) & 1 ? p.p : p.P);
  const body = stdPart(BODY, { front, side: (u, v) => row(v, u), back: (u, v) => row(v, u), top: p.k, bottom: p.P }, [
    [-3, -3, () => p.B], // cinturón de abajo
    [-4, -5, pleat], // falda tableada
    [-6, -7, pleat, 2], // vuelo de la falda
  ], 12);
  const neck = new Vox(16); // collar: cadenita + cruz (centrado con medio vóxel corrido)
  for (const y of [6, 7, 8, 9]) neck.set(0, y, 4, p.m);
  hCross(neck, 0, 0, 4, 6, 0xa8a6b0, p.w);
  const metal = new Vox(17); // hebillas, estoperoles y cadenas
  hRing(metal, -2, -3, 4, 4, 0x8e8a96, 0xa4a0ac); hRing(metal, -2, -7, 6, 4, 0x8e8a96, 0xa4a0ac);
  for (const x of [-7, -5, 4, 6]) { metal.set(x, -2, 4, p.m); metal.set(x, -6, 6, p.m); }
  for (const sx of [1, -1]) hChain(metal, [[2.8, -3.4, 3.0], [3.4, -4.9, 3.0], [3.6, -5.1, 4.1], [4.4, -7.0, 4.1], [5.0, -8.3, 3.6]].map(([x, y, z]) => [x * sx, y, z]), 0x8a8692, 0x7a7682);

  // ---- brazos: mangas acampanadas a rayas, aro en el brazo derecho de ella ----
  const armCol = (v) => (v <= 2 ? p.k : v === 3 ? p.G : v >= 10 ? p.s : stripe(1 - v));
  const arm = () => stdPart(ARM, { all: (u, v) => armCol(v), top: p.k, bottom: p.s }, [
    [-3, -6, (i, j) => stripe(j)], [-7, -9, (i, j) => stripe(j), 2]], 13);
  const armRing = new Vox(18); hRing(armRing, -4, -5, 4, 3, p.g, p.w);

  // ---- piernas: muslos, medias (correa con aro / banda y cruz) y botas gruesas ----
  const boot = (j) => (j === -6 || j === -8 || j === -11 ? SG : j === -12 ? p.p : SK);
  const legCol = (v, left) => {
    if (v >= 5) return boot(-1 - v);
    if (left) return v === 0 || v === 2 ? p.s : v === 1 ? p.K : p.k;
    return v <= 1 ? p.s : v === 2 ? p.G : p.k;
  };
  const leg = (left) => {
    const V = stdPart(LEG, { all: (u, v) => legCol(v, left), bottom: p.p }, [[-6, -10, (i, j) => boot(j)], [-11, -12, (i, j) => boot(j), 2]], 14);
    for (let i = -4; i < 4; i++) for (let k = -4; k < 4; k++) if (!V.has(i, -12, k)) V.set(i, -12, k, p.p); // suela
    for (let i = -3; i < 3; i++) for (const j of [-12, -11]) V.set(i, j, 4, boot(j)); // punta
    for (let j = -12; j <= -6; j++) for (const k of [2, 3, 4]) if (V.has(left ? -2 : 1, j, k)) V.set(left ? -2 : 1, j, k, 0x0b0a0c); // raya entre las dos botas
    return V;
  };
  const legAcc = new Vox(19); hRing(legAcc, -4, -7, 4, 3, p.g, p.w); // aro de la correa (pierna derecha de ella)
  const legCross = new Vox(20); hCross(legCross, 2, -10, 4, 4, p.g); // cruz en la media (pierna izquierda de ella)

  // ---- melena larga atrás y mechones ondulados al frente ----
  const back = new Vox(6);
  const hc = (i, j, k) => { const s = hash(i, j >> 1, k, 91); return s < 0.25 ? p.h : s > 0.93 ? p.x3 : p.H; };
  for (let i = -5; i < 5; i++) {
    const outer = Math.abs(i + 0.5) > 4, bot = 11 + Math.floor(hash(i, 1, 0, 3) * 3) + (outer ? 2 : 0);
    for (let j = bot; j < 24; j++) {
      const z = outer ? 2 : j >= 16 ? 0 : j >= 13 ? 1 : 2, wave = ((j + i) >> 2) & 1;
      back.set(i, j, -3 - z, hc(i, j, -3)); if (!outer || wave) back.set(i, j, -4 - z, hc(i, j, -4));
      if (j > 17 && !outer && hash(i, j, 5, 1) > 0.45) back.set(i, j, -5 - z, hc(i, j, -5));
    }
  }
  for (const [i, bot] of [[1, 17], [2, 16], [3, 18], [-4, 19], [-3, 18]]) {
    const b = bot + Math.floor(hash(i, 2, 0, 4) * 2);
    for (let j = b; j < 24; j++) { back.set(i, j, 2, hc(i, j, 2)); if (((j + i) & 3) < 2 && j > b + 1) back.set(i, j, 3, hc(i, j, 3)); }
  }

  const half = (to, vox, pos) => ({ ...E(to, vox, pos), scale: 0.5 });
  return { head, body, armR: arm(), armL: arm(), legR: leg(false), legL: leg(true), topY: maxJ + 1.5,
    extra: [E('tilt', back, [0, 0, 0], 'hairBack'), half('head', clips, [0, 0, 0]), half('body', neck, [-0.25, 0, 0]), half('body', metal, [0, 0, 0]),
      half('armR', armRing, [0, 0, 0]), half('legR', legAcc, [0, 0, 0]), half('legL', legCross, [0, 0, 0])] };
}

// =============================== RANA ===============================
function rana() {
  const p = { H: 0x1c1618, h: 0x2e2528, s: 0xf2e0e2, d: 0x1c1a20, e: 0x416e47, b: 0xf2c4cc, F: 0x63a24c, f: 0x4c8a3c, L: 0xc4dcaa,
    K: 0x18181c, k: 0x2a2a30, w: 0xf2f2f2, x: 0x101010, g: 0x9a9aa2 };
  const head = stdHead({ pal: p, seed: 21,
    face: ['HHHHHHHH', 'HHhHHhHH', 'HHHHHHHH', 'hHHhHHhH', 'sddssdds', 'sedssdes', 'sbssssbs', 'ssssssss'],
    bangs: ['FFFFFFFF', 'FHHHHHHF', 'FHhHHhHF', 'FHH.HHHF', 'F......F', 'F......F', 'F......F', 'f......f'],
    side: () => p.F, blob: { top: 1.6, side: 1.5, back: 1.9, rough: 0.4, down: 1, c1: p.F, c2: p.f, color: (i, j, k) => (hash(i, j, k, 5) < 0.2 ? p.f : p.F) } });
  const eye = () => { const V = new Vox(22); V.box(-1, 2, 0, 3, -1, 2, P({ front: A(['www', 'wxw', 'www'], p), all: p.F })); return V; };
  const front = A(['ffFFFFff', 'FFFFFFFF', 'FFFFFFFF', 'FFLLLLFF', 'FLLLLLLF', 'FLLLLLLF', 'FLLLLLLF', 'FFLLLLFF', 'FFFFFFFF', 'FFFFFFFF', 'ffffffff', 'KKKKKKKK'], p);
  const body = stdPart(BODY, { front, all: (u, v) => (v === 11 ? p.K : v === 10 ? p.f : p.F) }, [
    [4, -4, (i, j, k, s) => (s === 'front' ? artAt(front, i, -4, 8, bv(j)) : j === -4 ? p.f : p.F)]], 23);
  for (let i = -3; i < 3; i++) for (let j = 0; j < 5; j++) body.set(i, j, -4, j === 0 ? p.f : p.F); // capucha colgando
  const arm = () => stdPart(ARM, { all: (u, v) => (v >= 10 ? p.s : v === 9 ? p.f : p.F), bottom: p.s }, [[0, -8, () => p.F], [-9, -9, () => p.f]], 24);
  const leg = (left) => {
    const patch = left ? A(['....', '....', '....', '.FF.', 'FwFw', 'FFFF', '.FF.'], p) : () => null;
    const row = (v) => (v >= 11 ? p.w : v >= 9 ? p.F : v === 8 ? p.k : p.K);
    return stdPart(LEG, { front: (u, v) => patch(u, v) ?? row(v), all: (u, v) => row(v), bottom: p.w }, [
      [-1, -8, (i, j, k, s) => (s === 'front' && left ? artAt(patch, i, -2, 4, lv(j)) ?? p.K : p.K)],
      [-10, -12, (i, j) => (j === -12 ? p.w : p.F)]], 25);
  };
  return { head, body, armR: arm(), armL: arm(), legR: leg(false), legL: leg(true), topY: 12,
    extra: [E('head', eye(), [-2.5, 9, 1.5], 'ears', true), E('head', eye(), [2.5, 9, 1.5], 'ears', true)] };
}

// =============================== GATITA ===============================
function gatita() {
  const p = { H: 0x231a1d, h: 0x3a2a30, x3: 0x4a3640, s: 0xf3e2e4, d: 0x221d24, e: 0x8a4a62, b: 0xf6b6c6,
    P: 0xf4a6c0, p: 0xfcd2de, K: 0x19151a, W: 0xf3eff3, w: 0xffffff, x: 0x111111 };
  const head = stdHead({ pal: p, seed: 31,
    face: ['HHHHHHHH', 'HHhHHhHH', 'HHHHHHHH', 'hHHhHHhH', 'HddssddH', 'HedssdeH', 'HbssssbH', 'HssssssH'],
    bangs: ['HHHHHHHH', 'HhHHHHhH', 'HHHHHHHH', 'HH.HH.HH', 'H.H....H', 'H......H', 'H......H', 'H......H'],
    blob: { top: 2, side: 2, back: 2.6, front: 0.6, rough: 0.9, down: 4, seed: 4 } });
  // diadema de audífonos rosa sobre el pelo y orejeras
  let hy = 0;
  for (let i = -6; i < 6; i++) { const t = topAt(head, i, 0); hy = Math.max(hy, t); head.set(i, t + 1, 0, p.P); head.set(i, t + 1, -1, p.P); }
  for (const sx of [-1, 1]) {
    const x0 = sx < 0 ? -9 : 7;
    for (let i = x0; i < x0 + 2; i++) for (let j = 2; j < 7; j++) for (let k = -2; k < 2; k++) {
      const out = sx < 0 ? i === x0 : i === x0 + 1; head.set(i, j, k, out && j > 2 && j < 6 && k > -2 && k < 1 ? p.p : p.P);
    }
    for (let j = 7; j < topAt(head, sx * 6, 0); j++) head.set(sx < 0 ? -8 : 7, j, 0, p.P);
  }
  const ear = () => { const V = new Vox(32); for (let i = -2; i < 2; i++) for (let k = -1; k < 1; k++) V.set(i, 0, k, p.P);
    for (let i = -1; i < 1; i++) V.set(i, 1, 0, p.P), V.set(i, 1, -1, p.P); V.set(-1, 2, 0, p.P); V.set(-1, 0, 1, p.p); V.set(0, 0, 1, p.p); V.set(-1, 1, 1, p.p); return V; };
  const stripe = (v) => (v === 0 ? p.K : v >= 9 ? p.K : v & 1 ? p.P : p.K);
  const body = stdPart(BODY, { all: (u, v) => stripe(v) }, [
    [4, -3, (i, j) => stripe(bv(j))], [-4, -8, (i, j, k) => ((i + k) & 1 ? p.K : 0x2a2229)], [-7, -8, (i, j, k) => ((i + k) & 1 ? 0x2a2229 : p.K), 2]], 33);
  const arm = () => stdPart(ARM, { all: (u, v) => (v >= 10 ? p.s : v & 1 ? p.P : p.K), bottom: p.s }, [[0, -8, (i, j) => (av(j) & 1 ? p.P : p.K)]], 34);
  const leg = (left) => {
    const bunny = left ? A(['....', '....', '....', '....', '.w.w', '.www', '.wxw', '.www'], p) : () => null;
    const row = (v) => (v === 0 ? p.K : v <= 2 ? p.s : v === 3 ? p.P : v >= 11 ? p.w : v === 10 ? p.P : left ? p.K : p.W);
    return stdPart(LEG, { front: (u, v) => bunny(u, v) ?? row(v), all: (u, v) => row(v), bottom: p.w }, [[-11, -12, (i, j) => (j === -12 ? p.w : p.P)]], 35);
  };
  const back = longHair({ c1: p.H, c2: p.h, c3: p.x3, bottom: 13, front: true, frontBottom: 16, seed: 8, out: 1 });
  return { head, body, armR: arm(), armL: arm(), legR: leg(false), legL: leg(true), topY: hy + 3,
    extra: [E('tilt', back, [0, 0, 0], 'hairBack'), E('head', ear(), [-3, hy + 2, 0], 'ears', true), E('head', ear(), [3, hy + 2, 0], 'ears', true)] };
}

// =============================== ALCALDE ===============================
function fedora(V, F, f, band, w = 6.6) {
  for (let i = -7; i < 7; i++) for (let k = -7; k < 7; k++) if (Math.hypot(i + 0.5, k + 0.5) < w) V.set(i, 8, k, Math.hypot(i + 0.5, k + 0.5) > w - 1 ? f : F);
  for (let i = -4; i < 4; i++) for (let j = 9; j < 13; j++) for (let k = -4; k < 4; k++) {
    const edge = i === -4 || i === 3 || k === -4 || k === 3;
    if (!edge && j < 12) continue;
    V.set(i, j, k, j === 9 ? band : j === 12 && (i === -1 || i === 0) ? f : F);
  }
  for (let k = -3; k < 3; k++) V.set(-1, 13, k, F), V.set(0, 13, k, F);
}
function alcalde() {
  const p = { H: 0x15121a, h: 0x272232, s: 0xf1e0e2, d: 0x1c1a22, e: 0x6e6e7c, J: 0x17171b, j: 0x28282e, W: 0xeeeef0, T: 0x0b0b0d,
    g: 0x8e8e96, k: 0x0f0f12, G: 0x3a3a40, F: 0x131316, f: 0x222226, w: 0xe8e8ea };
  const head = stdHead({ pal: p, seed: 41,
    face: ['HHHHHHHH', 'HHHHHHHH', 'HhHHHhHH', 'hHHHhHHh', 'HddssddH', 'HedssdeH', 'HssssssH', 'HssssssH'],
    bangs: ['HHHHHHHH', 'HHHHHHHH', 'HHHhHHHH', 'HHH.HHH.', 'H....H.H', 'H......H', '........', '........'],
    blob: { top: 0, side: 1.4, back: 1.8, front: 0.6, rough: 0.8, down: 1, seed: 5 } });
  fedora(head, p.F, p.f, p.w);
  const front = A(['JjWTTWjJ', 'JjWTTWjJ', 'JJjTTjJJ', 'JJjTTjJJ', 'JJJTTJJJ', 'JJJTTJJJ', 'JJJJgJJJ', 'JJJJJJJJ', 'kkkggkkk', 'JJJJgJJJ', 'JJJJJJJJ', 'JJJJJJJJ'], p);
  const body = stdPart(BODY, { front, all: p.J }, [
    [5, -5, (i, j, k, s) => (s === 'front' ? (bv(j) <= 5 && i >= -2 && i <= 1 ? null : i === -3 || i === 2 ? p.j : p.J) : p.J)]], 43);
  const arm = () => stdPart(ARM, { all: (u, v) => (v >= 10 ? p.s : v === 9 ? p.W : p.J), bottom: p.s }, [[1, -7, () => p.J]], 44);
  const leg = () => stdPart(LEG, { all: (u, v) => (v === 11 ? p.G : v === 10 ? p.k : p.J), bottom: p.G }, [[-1, -10, () => p.J], [-11, -12, (i, j) => (j === -12 ? p.G : p.k)]], 45);
  return { head, body, armR: arm(), armL: arm(), legR: leg(), legL: leg(), topY: 14, extra: [] };
}

// =============================== DIABLITO ===============================
function diablito() {
  const p = { H: 0x161014, h: 0x2a1a20, x3: 0x8e1626, r: 0x8e1626, s: 0xf0dede, d: 0x1a1418, R: 0xff2a3c, b: 0xe8b0bc,
    K: 0x141114, k: 0x241c21, D: 0x8a1424, E: 0xc4223a, T: 0xe8404e, G: 0x3a2a2e };
  const head = stdHead({ pal: p, seed: 51,
    face: ['HHHHHHHH', 'HHrHHHrH', 'HHHHHHHH', 'hHHHhHHh', 'HddssddH', 'HRdssdRH', 'HssssssH', 'HssssssH'],
    bangs: ['HHHHHHHH', 'HrHHHHrH', 'HHHHHHHH', 'HH.HHH.H', 'H..H...H', 'H......H', 'H......H', '........'],
    blob: { top: 2, side: 1.7, back: 2.2, front: 0.6, rough: 1.2, down: 2, seed: 6 } });
  for (const sx of [-1, 1]) { // cuernos
    const i0 = sx < 0 ? -4 : 3, t = topAt(head, i0, 0);
    for (const [dx, dy, c] of [[0, 1, p.D], [sx, 1, p.D], [0, 2, p.E], [sx, 2, p.E], [sx, 3, p.E], [2 * sx, 4, p.E], [2 * sx, 5, p.T]])
      for (const k of dy < 3 ? [0, 1] : [0]) head.set(i0 + dx, t + dy, k, c);
  }
  const front = A(['KKKKKKKK', 'KKKKKKKK', 'KKEKKEKK', 'KKEEEEKK', 'KEEKKEEK', 'KEEEEEEK', 'KKEKKEKK', 'KKKKKKKK', 'KKKKKKKK', 'kkkkkkkk', 'KKKKKKKK', 'KKKKKKKK'], p);
  const body = stdPart(BODY, { front, all: (u, v) => (v === 9 ? p.k : p.K) }, [[5, -4, (i, j, k, s) => (s === 'front' ? artAt(front, i, -4, 8, bv(j)) : bv(j) === 9 ? p.k : p.K)]], 53);
  const st = (v) => (v >= 10 ? p.s : (v >> 1) & 1 ? p.D : p.K);
  const arm = () => stdPart(ARM, { all: (u, v) => st(v), bottom: p.s }, [[0, -8, (i, j) => st(av(j))]], 54);
  const leg = (left) => {
    const pat = A(left ? ['KKKK', 'KKDK', 'KKKK', 'KDKK', 'KKKK', 'KKKD', 'KKKK', 'KKKK', 'KKKK', 'KKKK', 'KKKK', 'DDDD'] : ['KKKK', 'KDKK', 'KKKK', 'KKKD', 'KKKK', 'KKKK', 'KDKK', 'KKKK', 'KKKK', 'KKKK', 'KKKK', 'DDDD'], p);
    return stdPart(LEG, { all: pat, bottom: p.D }, [[-1, -9, (i, j, k, s) => (s === 'front' ? artAt(pat, i, -2, 4, lv(j)) : p.K)], [-11, -12, (i, j) => (j === -12 ? p.D : p.K)]], 55);
  };
  const tail = new Vox(56);
  const path = [[0, 0, 0], [0, -1, -1], [0, -1, -2], [0, -2, -3], [0, -2, -4], [0, -1, -5], [0, 0, -6], [0, 1, -6]];
  for (const [x, y, z] of path) tail.set(x, y, z, p.D);
  for (const [x, y, z] of [[-1, 2, -6], [0, 2, -6], [1, 2, -6], [0, 3, -6], [-1, 2, -7], [0, 2, -7], [1, 2, -7], [0, 4, -6]]) tail.set(x, y, z, p.E);
  return { head, body, armR: arm(), armL: arm(), legR: leg(false), legL: leg(true), topY: 13, extra: [E('tilt', tail, [-0.5, 13, -2], 'tail')] };
}

// =============================== TELE ===============================
function tele() {
  const p = { G: 0x8c8c94, g: 0x5e5e66, k: 0x0e0e12, w: 0xf6f6f6, K: 0x141418, a: 0x24242a, P: 0x7a4ad8, q: 0xb294ff };
  const head = new Vox(61);
  const face = A(['GGGGGGGGGG', 'GkkkkkkkkG', 'GkkwkkwkkG', 'GkkwkkwkkG', 'GkkkkkkkkG', 'GkwkkkkwkG', 'GkkwwwwkkG', 'GGGGGGGGGG'], p);
  head.box(-5, 5, 0, 8, -4, 4, P({ front: face, all: (u, v) => (v === 3 && u % 2 ? p.g : p.G), back: p.g }));
  for (let i = -5; i < 5; i++) for (let j = 0; j < 8; j++) if (i === -5 || i === 4 || j === 0 || j === 7) head.set(i, j, 4, p.G); // marco
  for (let i = -4; i < 4; i++) for (let j = 1; j < 7; j++) for (let k = -6; k < -4; k++) head.set(i, j, k, p.g); // parte de atrás
  for (const [x, y] of [[-2, 8], [-2, 9], [-3, 10], [-3, 11], [1, 8], [1, 9], [2, 10], [2, 11]]) head.set(x, y, 0, p.a);
  head.set(-4, 12, 0, p.a); head.set(-3, 12, 0, p.a); head.set(2, 12, 0, p.a); head.set(3, 12, 0, p.a);
  const front = A(['KKKKKKKK', 'KKKKKKKK', 'KKKPPKKK', 'KKPqqPKK', 'KKPqqPKK', 'KKKPPKKK', 'KKKKKKKK', 'KKKKKKKK', 'aaaaaaaa', 'KKKKKKKK', 'KPKKKKPK', 'KKKKKKKK'], p);
  const body = stdPart(BODY, { front, all: (u, v) => (v === 8 ? p.a : p.K) }, [[5, -4, (i, j, k, s) => (s === 'front' ? artAt(front, i, -4, 8, bv(j)) : bv(j) === 8 ? p.a : p.K)]], 63);
  const ar = (v) => (v >= 10 ? p.a : v === 3 || v === 8 ? p.P : p.K);
  const arm = () => stdPart(ARM, { all: (u, v) => ar(v) }, [[0, -8, (i, j) => ar(av(j))]], 64);
  const lg = (v) => (v >= 10 ? p.a : v === 4 ? p.P : p.K);
  const leg = () => stdPart(LEG, { all: (u, v) => lg(v) }, [[-1, -9, (i, j) => lg(lv(j))], [-11, -12, () => p.a]], 65);
  const screen = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(8 * S, 6 * S), new THREE.MeshBasicMaterial({ color: 0x9fb8ff, transparent: true, opacity: 0 })); m.position.set(0, 4 * S, 4.05 * S); return m; };
  return { head, body, armR: arm(), armL: arm(), legR: leg(), legL: leg(), topY: 12, extra: [{ to: 'head', obj: screen, pos: [0, 0, 0], key: 'screen' }] };
}

// =============================== AZUL ===============================
function azul() {
  const p = { H: 0x7c9be0, h: 0x5f7ec8, x3: 0xa9c2f2, s: 0xf2e2e6, d: 0x1e2236, e: 0x4060a8, c: 0xf2c4cc, K: 0x15161c, k: 0x24262f,
    N: 0x252d52, w: 0xc0d0f4, S: 0x6a8cdc, T: 0x4a66b8, B: 0x7c9be0 };
  const head = stdHead({ pal: p, seed: 71,
    face: ['HHHHHHHH', 'HHhHHHhH', 'HHHHHHHH', 'hHHhHHhH', 'HddssddH', 'HedssdeH', 'HcsssscH', 'HssssssH'],
    bangs: ['HHHHHHHH', 'HhHHHHhH', 'HHHHHHHH', 'HH.HH.HH', 'H...H..H', 'H......H', 'H......H', '........'],
    blob: { top: 2, side: 1.8, back: 2.3, front: 0.6, rough: 1.1, down: 2, seed: 7 } });
  const ear = () => { const V = new Vox(72); for (let i = -2; i < 2; i++) for (let k = -1; k < 1; k++) V.set(i, 0, k, p.H);
    for (let i = -1; i < 1; i++) V.set(i, 1, 0, p.H), V.set(i, 1, -1, p.H); V.set(-1, 2, 0, p.H); V.set(-1, 0, 1, p.c); V.set(0, 0, 1, p.c); return V; };
  const front = A(['KKKKKKKK', 'KKKKKKKK', 'KKKKKKKK', 'KKKBBKKK', 'KBBBBBBK', 'KKBBBBKK', 'KKBKKBKK', 'KKKKKKKK', 'KKKKKKKK', 'kkkkkkkk', 'KKKKKKKK', 'KKKKKKKK'], p);
  const body = stdPart(BODY, { front, all: (u, v) => (v === 9 ? p.k : p.K) }, [
    [3, -4, (i, j, k, s) => (s === 'front' ? artAt(front, i, -4, 8, bv(j)) : bv(j) === 9 ? p.k : p.K)],
    [4, 5, (i, j) => (j === 5 ? p.S : p.T)], [4, 5, (i, j, k) => ((i + k) & 1 ? p.S : p.T), 2]], 73); // bufanda
  for (let j = -2; j < 4; j++) for (const i of [-3, -2]) body.set(i, j, 4, j % 2 ? p.S : p.T);
  const st = (v) => (v >= 10 ? p.s : (v >> 1) & 1 ? p.B : p.K);
  const arm = () => stdPart(ARM, { all: (u, v) => st(v), bottom: p.s }, [[0, -8, (i, j) => st(av(j))]], 74);
  const star = (i, j, k) => (hash(i, j, k, 9) > 0.86 ? p.w : p.N);
  const leg = () => stdPart(LEG, { all: (u, v) => (v >= 10 ? p.K : hash(u, v, 0, 3) > 0.85 ? p.w : p.N), bottom: p.k }, [[-1, -9, star], [-11, -12, (i, j) => (j === -12 ? p.k : p.K)]], 75);
  const hy = Math.max(topAt(head, -3, 0), topAt(head, 3, 0));
  return { head, body, armR: arm(), armL: arm(), legR: leg(), legL: leg(), topY: hy + 3,
    extra: [E('head', ear(), [-3, hy + 1, 0], 'ears', true), E('head', ear(), [3, hy + 1, 0], 'ears', true)] };
}

// =============================== AMARILLO ===============================
function amarillo() {
  const p = { H: 0x1a1416, h: 0x2c2428, s: 0xf2e0e2, d: 0x1c1a20, e: 0x6a5a40, Y: 0xf2c41e, y: 0xd2a40e, K: 0x151518, k: 0x26262a, W: 0xf0f0f0, x: 0x111111 };
  const head = stdHead({ pal: p, seed: 81,
    face: ['YYYYYYYY', 'YYYxxYYY', 'HHHHHHHH', 'hHHhHHhH', 'HddssddH', 'HedssdeH', 'HssssssH', 'HssssssH'],
    bangs: ['YYYYYYYY', 'YYYxxYYY', 'HHHHHHHH', 'H.HH.HHH', 'H......H', 'H......H', '........', '........'],
    blob: { top: 0, side: 1.3, back: 1.6, rough: 0.7, down: 1, seed: 8 } });
  for (let i = -5; i < 5; i++) for (let k = -5; k < 5; k++) { // gorra
    const out = i === -5 || i === 4 || k === -5 || k === 4;
    if (out) for (const j of [6, 7]) head.set(i, j, k, k === -5 && j === 6 && Math.abs(i + 0.5) < 2 ? p.K : p.Y);
    head.set(i, 8, k, Math.abs(i + 0.5) < 1 && Math.abs(k + 0.5) < 1 ? p.K : p.Y);
    if (Math.abs(i + 0.5) < 4 && Math.abs(k + 0.5) < 4) head.set(i, 9, k, p.Y);
  }
  for (let i = -4; i < 4; i++) for (let k = 5; k < 9; k++) if (k < 8 || Math.abs(i + 0.5) < 3) head.set(i, 6, k, p.y); // visera
  head.set(-1, 7, 4, p.K); head.set(0, 7, 4, p.K);
  const front = A(['YYWWWWYY', 'YYWxxWYY', 'YYWWWWYY', 'YYWxxWYY', 'YYWWWWYY', 'YYWxxWYY', 'YYWWWWYY', 'YYWWWWYY', 'YYKKKKYY', 'YYKKKKYY', 'yyyyyyyy', 'KKKKKKKK'], p);
  const body = stdPart(BODY, { front, all: (u, v) => (v === 11 ? p.K : v === 10 ? p.y : p.Y) }, [
    [5, -4, (i, j, k, s) => (s === 'front' ? (i >= -2 && i <= 1 ? null : p.Y) : bv(j) === 10 ? p.y : p.Y)]], 83);
  const ar = (u, v) => (v >= 10 ? p.s : v >= 6 ? ((u + v) & 1 ? p.K : p.Y) : p.Y);
  const arm = () => stdPart(ARM, { all: ar, bottom: p.s }, [[0, -8, (i, j, k) => ar(i + k + 8, av(j))]], 84);
  const lgc = (u, v) => (v === 11 ? p.K : v === 10 ? p.Y : v === 7 || v === 8 ? (u === 0 || u === 3 ? p.Y : p.K) : p.K);
  const leg = () => stdPart(LEG, { all: lgc, bottom: p.K }, [[-1, -9, (i, j) => (lv(j) === 7 || lv(j) === 8 ? p.Y : p.K)], [-11, -12, (i, j) => (j === -12 ? p.K : p.Y)]], 85);
  return { head, body, armR: arm(), armL: arm(), legR: leg(), legL: leg(), topY: 11, extra: [] };
}

// =============================== BRUJA ===============================
function bruja() {
  const p = { H: 0x1a1220, h: 0x2c2036, x3: 0x3a2a4a, s: 0xf1e0e4, d: 0x1e1824, e: 0x8a62b4, b: 0xf2c2d2, D: 0x2a1a40, E: 0x3e2860,
    P: 0x8b5ad8, q: 0xc0a0f4, k: 0x141018, K: 0x1e1626 };
  const head = stdHead({ pal: p, seed: 91,
    face: ['HHHHHHHH', 'HHHHHHHH', 'HhHHHHhH', 'hHHhHHhH', 'HddssddH', 'HedssdeH', 'HbssssbH', 'HssssssH'],
    bangs: ['HHHHHHHH', 'HHhHHhHH', 'HHHHHHHH', 'HH.HH.HH', 'H.....HH', 'H......H', 'H......H', 'H......H'],
    blob: { top: 1, side: 2.1, back: 2.7, front: 0.6, rough: 1, down: 4, seed: 9 } });
  for (let i = -9; i < 9; i++) for (let k = -9; k < 9; k++) { // ala ancha que cae en la orilla
    const r = Math.hypot(i + 0.5, k + 0.5); if (r > 8.2) continue;
    head.set(i, r > 6.8 ? 8 : 9, k, r > 7.4 ? p.E : p.D);
  }
  const cone = [[10, 4, 0], [11, 4, 0], [12, 3, 0], [13, 3, 1], [14, 2, 1], [15, 2, 1]];
  for (const [j, r, off] of cone) for (let i = -r; i < r; i++) for (let k = -r; k < r; k++) head.set(i + off, j, k, j === 10 ? p.P : p.D);
  head.set(-1, 10, 3, p.q); head.set(0, 10, 3, p.q);
  const tip = new Vox(92);
  for (const [x, y, w] of [[0, 0, 2], [1, 1, 2], [2, 2, 1], [3, 3, 1], [4, 3, 1]]) for (let i = 0; i < w; i++) for (let k = -1; k < w - 1; k++) tip.set(x + i, y, k, p.D);
  tip.set(4, 2, 0, p.P);
  const stars = { front: [[1, 3], [5, 6], [2, 9]], back: [[2, 2], [5, 7], [1, 10]], side: [[1, 4], [2, 9]] };
  const robe = (face) => (u, v) => {
    for (const [su, sv] of stars[face] || stars.side) { if (u === su && v === sv) return p.q; if (Math.abs(u - su) + Math.abs(v - sv) === 1) return p.P; }
    return face === 'front' && (u === 3 || u === 4) && v >= 2 ? p.k : v === 0 ? p.E : p.D;
  };
  const body = stdPart(BODY, { front: robe('front'), back: robe('back'), side: robe('side'), all: p.D }, [
    [2, -6, (i, j, k, s) => (s === 'front' && (i === -1 || i === 0) ? null : hash(i, j, k, 2) > 0.9 ? p.P : p.D)],
    [-7, -12, (i, j, k) => (j === -12 ? p.E : hash(i, j, k, 3) > 0.92 ? p.P : p.D)], [-10, -12, (i, j) => (j === -12 ? p.E : p.D), 2]], 93);
  const arm = () => stdPart(ARM, { all: (u, v) => (v >= 10 ? p.s : v === 5 && u === 1 ? p.P : p.D), bottom: p.s }, [
    [-3, -9, (i, j) => (j === -9 ? p.E : p.D)], [-7, -9, (i, j) => (j === -9 ? p.P : p.E), 2]], 94);
  const leg = () => stdPart(LEG, { all: (u, v) => (v >= 10 ? p.k : p.K), bottom: p.k }, [[-11, -12, () => p.k]], 95);
  const back = longHair({ c1: p.H, c2: p.h, c3: p.x3, bottom: 13, front: true, frontBottom: 16, seed: 10, out: 1 });
  return { head, body, armR: arm(), armL: arm(), legR: leg(), legL: leg(), topY: 18,
    extra: [E('tilt', back, [0, 0, 0], 'hairBack'), E('head', tip, [0, 16, 0], 'witchTip')] };
}

// =============================== BISABUELO (recuerdo) ===============================
function bisabuelo() {
  const p = { H: 0x8e8e8e, h: 0x707070, s: 0xe8cfc0, d: 0x2a2420, e: 0x5a4a40, B: 0xbcbcbc, F: 0x6a4a2a, f: 0x4a3018, J: 0x6a4a30, j: 0x5a3c24, W: 0xe8e0d0, T: 0x3a2410, k: 0x2a1a10 };
  const head = stdHead({ pal: p, seed: 101,
    face: ['HHHHHHHH', 'HHHHHHHH', 'hHHHHHHh', 'HssssssH', 'sddssdds', 'sesBBses', 'sBBBBBBs', 'BBBBBBBB'],
    bangs: ['........', '........', '........', '........', '........', '..BBBB..', 'BBBBBBBB', '.BBBBBB.'],
    blob: { top: 0, side: 1, back: 1.2, rough: 0.6, down: 0, seed: 11 } });
  fedora(head, p.F, p.f, p.f);
  const front = A(['JjWTTWjJ', 'JjWTTWjJ', 'JJjTTjJJ', 'JJJTTJJJ', 'JJJTTJJJ', 'JJJJJJJJ', 'JJJJJJJJ', 'JJJJJJJJ', 'kkkkkkkk', 'JJJJJJJJ', 'JJJJJJJJ', 'JJJJJJJJ'], p);
  const body = stdPart(BODY, { front, all: p.J }, [[5, -5, (i, j, k, s) => (s === 'front' && bv(j) <= 4 && i >= -2 && i <= 1 ? null : p.J)]], 103);
  const arm = () => stdPart(ARM, { all: (u, v) => (v >= 10 ? p.s : p.J), bottom: p.s }, [[1, -8, () => p.J]], 104);
  const leg = () => stdPart(LEG, { all: (u, v) => (v >= 10 ? p.k : p.J) }, [[-1, -9, () => p.J]], 105);
  return { head, body, armR: arm(), armL: arm(), legR: leg(), legL: leg(), topY: 14, extra: [] };
}

const DESIGNS = { melisa, rana, gatita, alcalde, diablito, tele, azul, amarillo, bruja, bisabuelo };

// ---------- skins PNG -> vóxeles (capa base + segunda capa en 3D) ----------
const SKIN_PARTS = {
  head: [0, 0, 8, 8, 8, 32, 0, HEAD], body: [16, 16, 8, 12, 4, 16, 32, BODY], armR: [40, 16, 4, 12, 4, 40, 32, ARM],
  armL: [32, 48, 4, 12, 4, 48, 48, ARM], legR: [0, 16, 4, 12, 4, 0, 32, LEG], legL: [16, 48, 4, 12, 4, 0, 48, LEG],
};
function skinDesign(img) {
  const px = (x, y) => { const i = (y * 64 + x) * 4, d = img.data; return d[i + 3] > 127 ? (d[i] << 16) | (d[i + 1] << 8) | d[i + 2] : null; };
  const tex = (ox, oy, w, h, d) => (face, u, v) => {
    const [rx, ry] = { front: [ox + d, oy + d], back: [ox + 2 * d + w, oy + d], right: [ox, oy + d], left: [ox + d + w, oy + d], top: [ox + d, oy], bottom: [ox + d + w, oy] }[face];
    return px(rx + u, ry + v);
  };
  const out = { topY: 9.5, extra: [] };
  for (const [name, [ox, oy, w, h, d, ox2, oy2, bx]] of Object.entries(SKIN_PARTS)) {
    const V = new Vox(ox + oy); V.box(...bx, tex(ox, oy, w, h, d)); V.shell(...bx, tex(ox2, oy2, w, h, d)); out[name] = V;
  }
  return out;
}

const CACHE = {};
export function charParts(name, img) {
  if (!CACHE[name]) {
    const d = DESIGNS[name] ? DESIGNS[name]() : skinDesign(img);
    d.armR.filter((i) => i < 2); d.armL.filter((i) => i >= -2); d.legR.filter((i) => i < 2); d.legL.filter((i) => i >= -2);
    const geo = {}; for (const k of ['head', 'body', 'armR', 'armL', 'legR', 'legL']) geo[k] = d[k].geometry();
    CACHE[name] = { geo, topY: d.topY, designed: !!DESIGNS[name], extra: d.extra.map((e) => ({ ...e, geo: e.vox ? e.vox.geometry() : null })) };
  }
  return CACHE[name];
}
