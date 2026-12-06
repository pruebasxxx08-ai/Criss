// Utilidades matemáticas. Todo es determinista: el mismo tiempo siempre da el mismo cuadro.

export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;

// Generador de números aleatorios con semilla (siempre da los mismos números).
export function azar(semilla = 1) {
  let s = semilla >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.rango = (a, b) => a + (b - a) * f();
  f.entero = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.signo = () => (f() < 0.5 ? -1 : 1);
  f.elegir = (lista) => lista[Math.floor(f() * lista.length)];
  return f;
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;

// 0 antes de a, 1 después de b, lineal entre medio.
export const tramo = (x, a, b) => {
  if (b === a || !Number.isFinite(b - a)) return x < a ? 0 : 1; // también sirve con tiempos "infinitos"
  return clamp((x - a) / (b - a));
};

export function suave(a, b, x) {
  const t = tramo(x, a, b);
  return t * t * (3 - 2 * t);
}

export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t) => t * t * t;
export const easeInOutSine = (t) => -(Math.cos(PI * t) - 1) / 2;
export function easeOutBack(t, s = 1.70158) {
  const c3 = s + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
}
export function easeOutElastic(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * PI) / 3)) + 1;
}

// Pulso: sube de 0 a 1 entre a y b, se queda, y baja entre c y d.
export function pulso(x, a, b, c, d) {
  return suave(a, b, x) * (1 - suave(c, d, x));
}

// Ruido suave 1D (para movimientos orgánicos: respiración, cabeza, luciérnagas...).
function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
export function ruido(x, semilla = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash1(i + semilla * 57.31);
  const b = hash1(i + 1 + semilla * 57.31);
  return (a + (b - a) * u) * 2 - 1; // de -1 a 1
}

// Ángulo más corto entre dos ángulos.
export function difAngulo(a, b) {
  let d = (b - a) % TAU;
  if (d > PI) d -= TAU;
  if (d < -PI) d += TAU;
  return d;
}

// Ruido suave 2D (para colinas).
function hash2(x, y, s) {
  const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}
export function ruido2D(x, y, semilla = 0) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, semilla);
  const b = hash2(x0 + 1, y0, semilla);
  const c = hash2(x0, y0 + 1, semilla);
  const d = hash2(x0 + 1, y0 + 1, semilla);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; // de 0 a 1
}
