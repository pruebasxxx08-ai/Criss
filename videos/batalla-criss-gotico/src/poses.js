// Biblioteca de poses y utilidades para animar personajes por keyframes.
// Convenciones del rig: el personaje mira a +Z. armR está en -X. Rotación X negativa = brazo adelante/arriba.
// armR [x,y,z]: z negativo = brazo hacia afuera (lado derecho). armL: z positivo = afuera.
import { Ease, clamp } from './util.js';

const KEYS = ['hips', 'spine', 'head', 'armR', 'armL', 'legR', 'legL'];
const NUMS = ['elbowR', 'elbowL', 'kneeR', 'kneeL'];

export const P = {
  stand: { armR: [0, 0, -4], armL: [0, 0, 4], elbowR: 6, elbowL: 6 },
  relaxed: { armR: [4, 0, -7], armL: [4, 0, 7], elbowR: 12, elbowL: 12, head: [3, 0, 0] },
  // pose "Bastard": brazos abiertos en cruz, cabeza agachada
  crossBow: { armR: [0, 0, -82], armL: [0, 0, 82], elbowR: 4, elbowL: 4, head: [28, 0, 0], spine: [6, 0, 0] },
  crossUp: { armR: [-6, 0, -86], armL: [-6, 0, 86], elbowR: 2, elbowL: 2, head: [-10, 0, 0], spine: [-6, 0, 0] },
  // sostener un cuadro a un lado (brazo derecho medio alzado)
  holdR: { armR: [-62, 0, -24], elbowR: 48, armL: [2, 0, 6], elbowL: 10 },
  holdRHigh: { armR: [-150, 0, -12], elbowR: 10, armL: [2, 0, 6], elbowL: 10, head: [-8, 0, 0] },
  holdBoth: { armR: [-70, 0, -40], armL: [-70, 0, 40], elbowR: 30, elbowL: 30 },
  // brazos abiertos mostrando dos cuadros
  showTwo: { armR: [-78, 0, -58], armL: [-78, 0, 58], elbowR: 12, elbowL: 12, head: [-4, 0, 0] },
  pointR: { armR: [-88, 0, -6], elbowR: 0, armL: [6, 0, 8], elbowL: 18 },
  pointL: { armL: [-88, 0, 6], elbowL: 0, armR: [6, 0, -8], elbowR: 18 },
  palmR: { armR: [-82, 0, -10], elbowR: 22, armL: [4, 0, 8], elbowL: 14, head: [-4, 0, 0] },
  raiseL: { armL: [-168, 0, 8], elbowL: 8, armR: [4, 0, -8], elbowR: 14, head: [-6, 0, 0] },
  raiseR: { armR: [-168, 0, -8], elbowR: 8, armL: [4, 0, 8], elbowL: 14, head: [-6, 0, 0] },
  handsHips: { armR: [8, 0, -34], armL: [8, 0, 34], elbowR: 95, elbowL: 95 },
  crossed: { armR: [-48, 0, 14], armL: [-48, 0, -14], elbowR: 112, elbowL: 112 },
  shrug: { armR: [-30, 0, -30], armL: [-30, 0, 30], elbowR: 90, elbowL: 90, head: [0, 0, 8] },
  scratch: { armR: [-158, 0, -36], elbowR: 128, armL: [2, 0, 8], elbowL: 12, head: [18, 0, 6] },
  cheer: { armR: [-170, 0, -24], armL: [-170, 0, 24], elbowR: 10, elbowL: 10, head: [-12, 0, 0] },
  hugJacket: { armR: [-64, 0, 18], armL: [-64, 0, -18], elbowR: 96, elbowL: 96, head: [10, 0, 0] },
  catchUp: { armR: [-130, 0, -10], armL: [-130, 0, 10], elbowR: 20, elbowL: 20, head: [-14, 0, 0] },
  grabCoat: { armR: [-110, 0, 40], elbowR: 120, armL: [-110, 0, -40], elbowL: 120, head: [6, 0, 0] },
  windUp: { armR: [-175, 0, -20], elbowR: 40, armL: [10, 0, 12], elbowL: 14, spine: [-6, 8, 0], head: [-6, 0, 0] },
  throwFwd: { armR: [-70, 30, -10], elbowR: 4, armL: [16, 0, 14], elbowL: 14, spine: [8, -12, 0], head: [2, -10, 0] },
  laugh: { armR: [10, 0, -14], armL: [10, 0, 14], elbowR: 70, elbowL: 70, head: [-22, 0, 0], spine: [-10, 0, 0] },
  sleepy: { armR: [2, 0, -3], armL: [2, 0, 3], elbowR: 4, elbowL: 4, head: [30, 0, 10], spine: [8, 0, 0] },
  startled: { armR: [-40, 0, -50], armL: [-40, 0, 50], elbowR: 60, elbowL: 60, head: [-12, 0, 0], spine: [-8, 0, 0] },
  proud: { armR: [-62, 0, -24], elbowR: 48, armL: [8, 0, 34], elbowL: 95, head: [-12, 0, 0], spine: [-6, 0, 0] },
  sad: { armR: [-40, 0, -14], elbowR: 40, armL: [4, 0, 4], elbowL: 8, head: [26, 0, 0], spine: [10, 0, 0] },
  // arrastrado por los guardias: brazos agarrados hacia atrás, señalando con el derecho
  dragged: { armL: [24, 0, 40], elbowL: 30, armR: [-92, 0, -8], elbowR: 0, spine: [-14, 0, 0], head: [-6, 0, 0], legR: [-24, 0, 0], legL: [-12, 0, 0], kneeR: 8, kneeL: 14 },
  grabbing: { armR: [-74, 0, 22], armL: [-74, 0, -22], elbowR: 40, elbowL: 40, spine: [12, 0, 0] },
  bowHead: { head: [24, 0, 0], spine: [6, 0, 0] },
};

export function lerpPose(a, b, k) {
  const o = {};
  for (const key of KEYS) {
    const x = a[key], y = b[key];
    if (!x && !y) continue;
    const xa = x || [0, 0, 0], ya = y || [0, 0, 0];
    o[key] = [xa[0] + (ya[0] - xa[0]) * k, (xa[1] || 0) + ((ya[1] || 0) - (xa[1] || 0)) * k, (xa[2] || 0) + ((ya[2] || 0) - (xa[2] || 0)) * k];
  }
  for (const key of NUMS) {
    const x = a[key] ?? 0, y = b[key] ?? 0;
    if (a[key] == null && b[key] == null) continue;
    o[key] = x + (y - x) * k;
  }
  return o;
}

// Mezcla parcial: aplica 'over' sobre 'base' sólo en las claves que 'over' define
export function overlay(base, over, k = 1) {
  const o = { ...base };
  for (const key of KEYS) if (over[key]) { const x = base[key] || [0, 0, 0], y = over[key]; o[key] = [x[0] + (y[0] - x[0]) * k, (x[1] || 0) + ((y[1] || 0) - (x[1] || 0)) * k, (x[2] || 0) + ((y[2] || 0) - (x[2] || 0)) * k]; }
  for (const key of NUMS) if (over[key] != null) { const x = base[key] ?? 0; o[key] = x + (over[key] - x) * k; }
  return o;
}

export function addTo(p, key, v) {
  const a = p[key] || [0, 0, 0];
  p[key] = [a[0] + (v[0] || 0), (a[1] || 0) + (v[1] || 0), (a[2] || 0) + (v[2] || 0)];
}

// Keyframes de pose: keys = [[t, pose (objeto o nombre), dur de transición, ease]]
// En t la pose empieza a transicionar desde la anterior y tarda 'dur' segundos.
export function poseAt(keys, t) {
  const get = (p) => (typeof p === 'string' ? P[p] : p);
  let cur = get(keys[0][1]);
  for (let i = 1; i < keys.length; i++) {
    const [tk, pk, dur = 0.25, ease = 'inOutCubic'] = keys[i];
    if (t < tk) break;
    const k = dur <= 0 ? 1 : clamp((t - tk) / dur);
    const e = (Ease[ease] || Ease.inOutCubic)(k);
    cur = lerpPose(cur, get(pk), e);
  }
  return cur;
}

// Respiración y balanceo (aditivo)
export function idleLayer(p, t, seed = 0, amt = 1) {
  const s = Math.sin(t * 2.0 + seed), s2 = Math.sin(t * 1.3 + seed * 1.7);
  addTo(p, 'spine', [s * 1.2 * amt, s2 * 1.5 * amt, 0]);
  addTo(p, 'head', [Math.sin(t * 2.0 + seed + 0.7) * 1.4 * amt, s2 * 3 * amt, 0]);
  addTo(p, 'armR', [s * 1.5 * amt, 0, -Math.abs(s) * 1.2 * amt]);
  addTo(p, 'armL', [s * 1.5 * amt, 0, Math.abs(s) * 1.2 * amt]);
  return p;
}

// Ciclo de caminar (aditivo) según fase (en ciclos) y cantidad 0..1
export function walkLayer(p, phase, amt = 1, swing = 32) {
  if (amt <= 0.001) return p;
  const a = Math.sin(phase * Math.PI * 2);
  const b = Math.sin(phase * Math.PI * 2 + Math.PI / 2);
  addTo(p, 'legR', [a * swing * amt, 0, 0]);
  addTo(p, 'legL', [-a * swing * amt, 0, 0]);
  p.kneeR = (p.kneeR || 0) + Math.max(0, -b) * 28 * amt;
  p.kneeL = (p.kneeL || 0) + Math.max(0, b) * 28 * amt;
  addTo(p, 'armR', [-a * swing * 0.75 * amt, 0, 0]);
  addTo(p, 'armL', [a * swing * 0.75 * amt, 0, 0]);
  addTo(p, 'spine', [3 * amt, a * 4 * amt, 0]);
  return p;
}

// Gestos al hablar (aditivo), proporcional a la boca
export function talkLayer(p, t, mouth, amt = 1, seed = 0) {
  const g = Math.sin(t * 5.3 + seed) * mouth;
  addTo(p, 'head', [Math.sin(t * 9.1 + seed) * 2.5 * mouth * amt, Math.sin(t * 3.1) * 3 * mouth * amt, 0]);
  addTo(p, 'spine', [g * 1.5 * amt, 0, 0]);
  return p;
}

// Trayectoria por puntos [[t,[x,z],yaw]] -> {x,z,yaw,speed}; la fase de caminar se integra por distancia
export function pathAt(keys, t) {
  if (t <= keys[0][0]) return { x: keys[0][1][0], z: keys[0][1][1], yaw: keys[0][2], moving: 0, dist: 0 };
  let dist = 0;
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, p0, y0, ease = 'inOutSine'] = keys[i], [t1, p1, y1] = keys[i + 1];
    const seg = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (t < t1) {
      const u = clamp((t - t0) / (t1 - t0));
      const e = (Ease[ease] || Ease.inOutSine)(u);
      const x = p0[0] + (p1[0] - p0[0]) * e, z = p0[1] + (p1[1] - p0[1]) * e;
      // yaw gira rápido al inicio del tramo
      const yk = Ease.outCubic(clamp(u * 3));
      const yaw = y0 + (y1 - y0) * yk;
      const moving = seg > 0.5 ? Math.sin(Math.PI * clamp(u * 1.0)) * 0.6 + 0.4 * (u > 0.02 && u < 0.98 ? 1 : 0) : 0;
      return { x, z, yaw, moving: seg > 0.5 ? moving : 0, dist: dist + seg * e };
    }
    dist += seg;
  }
  const L = keys[keys.length - 1];
  return { x: L[1][0], z: L[1][1], yaw: L[2], moving: 0, dist };
}
