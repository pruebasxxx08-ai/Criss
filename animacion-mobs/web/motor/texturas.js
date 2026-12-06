// Texturas pixeladas hechas con código (no se usa ninguna imagen externa).
import * as THREE from 'three';
import { azar, TAU } from './util.js';

// ---------- Ayudantes ----------

function hexARgb(hex) {
  const n = typeof hex === 'string' ? parseInt(hex.replace('#', ''), 16) : hex;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Crea un lienzo de w x h y deja pintar pixel por pixel.
export function lienzo(w, h, pintar) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const px = (x, y, color, a = 1) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const [r, gg, b] = Array.isArray(color) ? color : hexARgb(color);
    const i = (y * w + x) * 4;
    img.data[i] = r;
    img.data[i + 1] = gg;
    img.data[i + 2] = b;
    img.data[i + 3] = Math.round(a * 255);
  };
  pintar(px, w, h);
  g.putImageData(img, 0, 0);
  return c;
}

// Convierte un lienzo en textura pixelada (bordes nítidos de cerca, suave de lejos).
export function aTextura(canvas, { repetir = false, pixel = true, color = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (pixel) {
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestMipmapLinearFilter;
  } else {
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
  }
  t.anisotropy = 16;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function paleta(rnd, colores, pesos) {
  if (!pesos) return colores[Math.floor(rnd() * colores.length)];
  let total = pesos.reduce((a, b) => a + b, 0);
  let r = rnd() * total;
  for (let i = 0; i < colores.length; i++) {
    r -= pesos[i];
    if (r <= 0) return colores[i];
  }
  return colores[colores.length - 1];
}

const cache = new Map();
function enCache(clave, crear) {
  if (!cache.has(clave)) cache.set(clave, crear());
  return cache.get(clave);
}

// ---------- Mundo ----------

const VERDES = ['#4f8a2c', '#5b9a33', '#66a83a', '#4a7f29', '#71b241', '#3f7424'];
const TIERRAS = ['#7a5636', '#6b4a2e', '#86603c', '#5e4128', '#8d6743'];

export const pastoArriba = () =>
  enCache('pastoArriba', () =>
    aTextura(
      lienzo(16, 16, (px) => {
        const r = azar(11);
        for (let y = 0; y < 16; y++)
          for (let x = 0; x < 16; x++) px(x, y, paleta(r, VERDES, [3, 4, 2, 3, 1, 2]));
      }),
    ),
  );

export const pastoLado = () =>
  enCache('pastoLado', () =>
    aTextura(
      lienzo(16, 16, (px) => {
        const r = azar(12);
        for (let x = 0; x < 16; x++) {
          const borde = 3 + (r() < 0.45 ? 1 : 0) + (r() < 0.2 ? 1 : 0);
          for (let y = 0; y < 16; y++) {
            if (y < borde) px(x, y, paleta(r, VERDES, [3, 4, 2, 3, 1, 2]));
            else if (r() < 0.04) px(x, y, '#8f8a80');
            else px(x, y, paleta(r, TIERRAS));
          }
        }
      }),
    ),
  );

export const tierra = () =>
  enCache('tierra', () =>
    aTextura(
      lienzo(16, 16, (px) => {
        const r = azar(13);
        for (let y = 0; y < 16; y++)
          for (let x = 0; x < 16; x++) px(x, y, r() < 0.05 ? '#8f8a80' : paleta(r, TIERRAS));
      }),
    ),
  );

export const troncoLado = () =>
  enCache('troncoLado', () =>
    aTextura(
      lienzo(16, 16, (px) => {
        const r = azar(14);
        const tonos = ['#5a4026', '#4b3520', '#6b4c2d', '#3f2c1a'];
        for (let x = 0; x < 16; x++) {
          const base = r.entero(0, 2);
          for (let y = 0; y < 16; y++) {
            let k = base + (r() < 0.3 ? 1 : 0);
            if (r() < 0.06) k = 3;
            px(x, y, tonos[Math.min(3, k)]);
          }
        }
      }),
    ),
  );

export const troncoArriba = () =>
  enCache('troncoArriba', () =>
    aTextura(
      lienzo(16, 16, (px) => {
        const r = azar(15);
        for (let y = 0; y < 16; y++)
          for (let x = 0; x < 16; x++) {
            const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
            let c;
            if (d > 6.5) c = '#4b3520';
            else c = Math.floor(d) % 2 === 0 ? '#a7824f' : '#8c6a3e';
            if (r() < 0.08) c = '#9c7748';
            px(x, y, c);
          }
      }),
    ),
  );

export const hojas = () =>
  enCache('hojas', () =>
    aTextura(
      lienzo(16, 16, (px) => {
        const r = azar(16);
        const tonos = ['#2f6b25', '#3a7d2c', '#276020', '#448a33', '#1f5219'];
        for (let y = 0; y < 16; y++)
          for (let x = 0; x < 16; x++) {
            if (r() < 0.2) continue; // huecos transparentes
            px(x, y, paleta(r, tonos, [3, 3, 2, 1, 1]));
          }
      }),
    ),
  );

export const hierba = () =>
  enCache('hierba', () =>
    aTextura(
      lienzo(16, 16, (px) => {
        const r = azar(17);
        for (let i = 0; i < 9; i++) {
          let x = r.entero(1, 14);
          const alto = r.entero(5, 13);
          for (let y = 15; y > 15 - alto; y--) {
            px(x, y, paleta(r, VERDES));
            if (r() < 0.25) x += r.signo();
          }
        }
      }),
    ),
  );

export const flor = (color) =>
  enCache('flor' + color, () =>
    aTextura(
      lienzo(16, 16, (px) => {
        for (let y = 8; y < 16; y++) px(8, y, '#3f7424');
        px(7, 12, '#4f8a2c');
        px(9, 11, '#4f8a2c');
        const p = [
          [8, 5], [7, 6], [9, 6], [8, 7], [6, 6], [10, 6], [8, 4],
        ];
        p.forEach(([x, y]) => px(x, y, color));
        px(8, 6, '#f4d35e');
      }),
    ),
  );

// ---------- Huesos ----------

const HUESOS = ['#e3dfcf', '#d4cfbd', '#c9c3b0', '#bdb6a1', '#ece8da'];

export const hueso = () =>
  enCache('hueso', () =>
    aTextura(
      lienzo(16, 16, (px) => {
        const r = azar(21);
        for (let y = 0; y < 16; y++)
          for (let x = 0; x < 16; x++) {
            let c = paleta(r, HUESOS, [4, 4, 2, 1, 2]);
            if (r() < 0.025) c = '#a39c86';
            px(x, y, c);
          }
      }),
      { repetir: true },
    ),
  );

// Cara de la calavera (8 x 6): B hueso, D hueco oscuro, E pupila brillante, N nariz, T diente, d hueco entre dientes.
const CRANEO = [
  'BBBBBBBB',
  'BBBBBBBB',
  'BDDBBDDB',
  'BDEBBEDB',
  'BBBNNBBB',
  'BTdTTdTB',
];
const QUIJADA = ['TdTTdT', 'BBBBBB'];

function pintarCara(px, filas, brillo) {
  const r = azar(22);
  filas.forEach((fila, y) =>
    [...fila].forEach((ch, x) => {
      if (brillo) {
        px(x, y, ch === 'E' ? '#ffffff' : ch === 'D' ? '#2a1640' : '#000000');
        return;
      }
      const c = {
        B: paleta(r, HUESOS, [4, 4, 2, 1, 2]),
        D: '#15110f',
        E: '#1d1426',
        N: '#2a231e',
        T: '#f1eee2',
        d: '#3b342c',
      }[ch];
      px(x, y, c);
    }),
  );
}

export const calavera = () => enCache('calavera', () => aTextura(lienzo(8, 6, (px) => pintarCara(px, CRANEO, false))));
export const calaveraBrillo = () =>
  enCache('calaveraBrillo', () => aTextura(lienzo(8, 6, (px) => pintarCara(px, CRANEO, true))));
export const quijada = () => enCache('quijada', () => aTextura(lienzo(6, 2, (px) => pintarCara(px, QUIJADA, false))));

// ---------- Cielo ----------

export const luna = () =>
  enCache('luna', () =>
    aTextura(
      lienzo(32, 32, (px) => {
        const r = azar(31);
        const crateres = [
          [12, 11, 3], [20, 17, 4], [14, 21, 2], [21, 9, 2], [9, 17, 2],
        ];
        for (let y = 0; y < 32; y++)
          for (let x = 0; x < 32; x++) {
            const dx = x + 0.5 - 16;
            const dy = y + 0.5 - 16;
            const d = Math.hypot(dx, dy);
            if (d > 13) continue;
            let c = r() < 0.5 ? '#eef1f7' : '#e3e8f1';
            for (const [cx, cy, cr] of crateres) {
              const dc = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
              if (dc < cr) c = dc < cr - 1 ? '#c3cada' : '#b2bbcd';
            }
            if (d > 11.8) c = '#cfd6e4';
            px(x, y, c);
          }
      }),
    ),
  );

export const halo = () =>
  enCache('halo', () =>
    aTextura(
      lienzo(64, 64, (px) => {
        for (let y = 0; y < 64; y++)
          for (let x = 0; x < 64; x++) {
            const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32) / 32;
            const a = Math.max(0, 1 - d);
            px(x, y, '#ffffff', a * a * a);
          }
      }),
      { pixel: false },
    ),
  );

// ---------- Magia ----------

function glifos(semilla, n) {
  const r = azar(semilla);
  const lista = [];
  for (let i = 0; i < n; i++) {
    let g;
    do {
      g = [];
      for (let k = 0; k < 15; k++) g.push(r() < 0.5 ? 1 : 0);
    } while (g.reduce((a, b) => a + b, 0) < 6);
    lista.push(g);
  }
  return lista;
}

// Círculo grande de invocación (pixel art, blanco: el color se pone en el material).
export const circuloGrande = () =>
  enCache('circuloGrande', () =>
    aTextura(
      lienzo(160, 160, (px, w) => {
        const c = w / 2;
        const gl = glifos(41, 20);
        const r = azar(42);
        for (let y = 0; y < w; y++)
          for (let x = 0; x < w; x++) {
            const dx = x + 0.5 - c;
            const dy = y + 0.5 - c;
            const d = Math.hypot(dx, dy);
            let th = Math.atan2(dy, dx);
            if (th < 0) th += TAU;
            let a = 0;
            if (d > 77 && d < 79) a = 1;
            else if (d > 73.5 && d < 74.5) a = 0.85;
            else if (d >= 63 && d < 73) {
              const sec = TAU / 20;
              const s = Math.floor(th / sec);
              const u = (th - s * sec) / sec;
              if (u > 0.25 && u < 0.75) {
                const gx = Math.floor(((u - 0.25) / 0.5) * 3);
                const gy = Math.floor(((d - 63) / 10) * 5);
                if (gl[s][gy * 3 + gx]) a = 0.95;
              } else if (u > 0.92 || u < 0.08) {
                if (d > 66 && d < 70) a = 0.6;
              }
            } else if (d > 61 && d < 62.2) a = 0.9;
            else if (d < 61) {
              // dos cuadros girados (octagrama) y un anillo interior
              for (const giro of [0, Math.PI / 4]) {
                const u = dx * Math.cos(giro) - dy * Math.sin(giro);
                const v = dx * Math.sin(giro) + dy * Math.cos(giro);
                const m = Math.max(Math.abs(u), Math.abs(v));
                if (Math.abs(m - 43) < 0.75) a = 0.8;
              }
              if (d > 30 && d < 31.2) a = 0.9;
              if (d > 25 && d < 30) {
                const sec = TAU / 8;
                const u = (th % sec) / sec;
                if (u > 0.4 && u < 0.6) a = 0.7;
              }
              if (d < 4 || (d > 9 && d < 10)) a = 0.8;
            }
            if (a > 0) px(x, y, '#ffffff', a * (0.82 + 0.18 * r()));
          }
      }),
    ),
  );

// Círculo chico (debajo de cada mob).
export const circuloChico = () =>
  enCache('circuloChico', () =>
    aTextura(
      lienzo(48, 48, (px, w) => {
        const c = w / 2;
        const gl = glifos(43, 8);
        for (let y = 0; y < w; y++)
          for (let x = 0; x < w; x++) {
            const dx = x + 0.5 - c;
            const dy = y + 0.5 - c;
            const d = Math.hypot(dx, dy);
            let th = Math.atan2(dy, dx);
            if (th < 0) th += TAU;
            let a = 0;
            if (d > 22 && d < 23.5) a = 1;
            else if (d >= 16 && d < 21) {
              const sec = TAU / 8;
              const s = Math.floor(th / sec);
              const u = (th - s * sec) / sec;
              if (u > 0.3 && u < 0.7) {
                const gx = Math.floor(((u - 0.3) / 0.4) * 3);
                const gy = Math.floor(((d - 16) / 5) * 5);
                if (gl[s][gy * 3 + gx]) a = 0.9;
              }
            } else if (d > 14 && d < 15) a = 0.85;
            else if (d < 14) {
              const u = Math.abs(dx);
              const v = Math.abs(dy);
              if ((u < 0.8 && v < 11) || (v < 0.8 && u < 11)) a = 0.7;
              if (d < 3) a = 1;
            }
            if (a > 0) px(x, y, '#ffffff', a);
          }
      }),
    ),
  );

export const grietas = () =>
  enCache('grietas', () =>
    aTextura(
      lienzo(32, 32, (px) => {
        const r = azar(44);
        for (let k = 0; k < 7; k++) {
          let x = 16;
          let y = 16;
          const ang = (k / 7) * TAU + r.rango(-0.3, 0.3);
          const largo = r.entero(8, 15);
          for (let i = 0; i < largo; i++) {
            px(Math.round(x), Math.round(y), '#0c0806', 0.95);
            if (r() < 0.3) px(Math.round(x) + 1, Math.round(y), '#0c0806', 0.7);
            x += Math.cos(ang) + r.rango(-0.6, 0.6);
            y += Math.sin(ang) + r.rango(-0.6, 0.6);
          }
        }
      }),
    ),
  );

export const anillo = () =>
  enCache('anillo', () =>
    aTextura(
      lienzo(64, 64, (px) => {
        for (let y = 0; y < 64; y++)
          for (let x = 0; x < 64; x++) {
            const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32);
            if (d > 27 && d < 31) px(x, y, '#ffffff', d > 29 ? 1 : 0.55);
          }
      }),
    ),
  );

// Degradado vertical para los rayos de luz.
export const degradadoRayo = () =>
  enCache('rayo', () =>
    aTextura(
      lienzo(8, 128, (px, w, h) => {
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const v = 1 - y / (h - 1); // 1 abajo
            const borde = 1 - Math.abs((x + 0.5) / w - 0.5) * 2;
            px(x, y, '#ffffff', Math.pow(1 - v, 1.6) * (0.35 + 0.65 * borde));
          }
      }),
      { pixel: false },
    ),
  );

// Ruido suave repetible para la neblina del suelo.
export const niebla = () =>
  enCache('niebla', () => {
    const N = 128;
    const capas = [
      [4, 0.5], [8, 0.3], [16, 0.2],
    ];
    const tablas = capas.map(([p], i) => {
      const r = azar(51 + i);
      return Array.from({ length: p * p }, () => r());
    });
    const valor = (x, y) => {
      let v = 0;
      capas.forEach(([p, peso], i) => {
        const fx = (x / N) * p;
        const fy = (y / N) * p;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = fx - x0;
        const ty = fy - y0;
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const g = (a, b) => tablas[i][((b % p) + p) % p * p + (((a % p) + p) % p)];
        const a = g(x0, y0) + (g(x0 + 1, y0) - g(x0, y0)) * sx;
        const b = g(x0, y0 + 1) + (g(x0 + 1, y0 + 1) - g(x0, y0 + 1)) * sx;
        v += (a + (b - a) * sy) * peso;
      });
      return v;
    };
    return aTextura(
      lienzo(N, N, (px) => {
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            const v = valor(x, y);
            px(x, y, '#ffffff', Math.max(0, Math.min(1, (v - 0.35) * 2.2)));
          }
      }),
      { pixel: false, repetir: true },
    );
  });

export const hojasPino = () =>
  enCache('hojasPino', () =>
    aTextura(
      lienzo(16, 16, (px) => {
        const r = azar(18);
        const tonos = ['#1f3d2a', '#24492f', '#2c5637', '#183224', '#335f3c'];
        for (let y = 0; y < 16; y++)
          for (let x = 0; x < 16; x++) {
            if (r() < 0.12) continue;
            px(x, y, paleta(r, tonos, [3, 3, 2, 2, 1]));
          }
      }),
    ),
  );
