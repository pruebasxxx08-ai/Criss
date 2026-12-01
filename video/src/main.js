import * as THREE from 'three';
import { W, H, FPS, makeTextures, loadSkins, newCamera } from './engine.js';
import { SHOTS } from './shots.js';
import { SUBS } from './subs.js';
import { TIMEMAP } from './timemap.js';

// tiempo del video final (ajustado a la voz) -> tiempo original del guion
function warp(tau) {
  const m = TIMEMAP.find(([A, B]) => tau < B) || TIMEMAP[TIMEMAP.length - 1];
  const [A, B, a, b] = m;
  return Math.min(b - 1e-4, a + Math.max(0, tau - A) / (B - A) * (b - a));
}

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false); renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const out = document.createElement('canvas'); out.width = W; out.height = H;
const ctx = out.getContext('2d');

// ---- subtítulos: frases partidas en bloques de pocas palabras ----
const CHUNKS = [];
for (const [t0, t1, text] of SUBS) {
  const words = text.split(/\s+/); const groups = []; let cur = [];
  for (const w of words) {
    cur.push(w);
    const len = cur.join(' ').length;
    if (cur.length >= 3 || len > 16 || /[.,:?!…]$/.test(w)) { groups.push(cur.join(' ')); cur = []; }
  }
  if (cur.length) groups.push(cur.join(' '));
  const total = groups.reduce((a, g) => a + g.length + 4, 0); let t = t0;
  for (const g of groups) { const d = (t1 - t0) * (g.length + 4) / total; CHUNKS.push([t, t + d, g]); t += d; }
}
function drawSub(t) {
  const c = CHUNKS.find(([a, b]) => t >= a && t < b); if (!c) return;
  const txt = c[2].toUpperCase(); const shout = /¡|!/.test(c[2]) && c[2] === c[2].toUpperCase();
  const pop = Math.min(1, (t - c[0]) * 10);
  ctx.save(); ctx.translate(W / 2, H * 0.7); ctx.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop);
  ctx.font = 'bold 62px DejaVu Sans'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const words = txt.split(' '); const lines = []; let line = '';
  for (const w of words) { const test = line ? line + ' ' + w : w; if (ctx.measureText(test).width > W - 80 && line) { lines.push(line); line = w; } else line = test; }
  lines.push(line);
  lines.forEach((l, i) => {
    const y = (i - (lines.length - 1) / 2) * 72;
    ctx.lineWidth = 14; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round'; ctx.strokeText(l, 0, y);
    ctx.fillStyle = shout ? '#ffe11a' : '#ffffff'; ctx.fillText(l, 0, y);
  });
  ctx.restore();
}

// ---- tomas ----
const built = new Map();
function getShot(t) {
  const i = SHOTS.findIndex((s) => t >= s.t0 && t < s.t1);
  const s = SHOTS[i < 0 ? SHOTS.length - 1 : i];
  if (!built.has(s)) {
    const scene = new THREE.Scene(); const o = s.build(scene) || {};
    o.scene = scene; o.camera = newCamera(48); built.set(s, o);
    // libera tomas que ya pasaron
    for (const [k, v] of built) if (k.t1 <= s.t0) { v.scene.traverse((m) => m.geometry && m.geometry.dispose()); built.delete(k); }
  }
  return [s, built.get(s)];
}

window.DURATION = TIMEMAP[TIMEMAP.length - 1][1];
window.FPS = FPS;
window.renderFrame = (frame, quality = 0.9) => {
  const t = warp(frame / FPS);
  const [s, o] = getShot(t);
  s.update(o, t - s.t0, s.t1 - s.t0);
  renderer.render(o.scene, o.camera);
  ctx.drawImage(renderer.domElement, 0, 0);
  if (s.overlay) s.overlay(ctx, t - s.t0);
  drawSub(t);
  return out.toDataURL('image/jpeg', quality);
};
window.ready = (async () => {
  makeTextures();
  await loadSkins(['protagonista', 'lia', 'mama', 'nino', 'senora', 'vecina', 'alcalde', 'abuelo', 'vecino', 'ladron', 'oso', 'aldeano1', 'aldeano2', 'aldeano3', 'luto']);
  await document.fonts.ready;
  return true;
})();
