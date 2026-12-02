import * as THREE from 'three';
import { W, H, FPS, makeTextures, loadSkins, newCamera } from './engine.js';
import { SHOTS } from './shots.js';
import { SUBS } from './subs.js';
import { TIMEMAP } from './timemap.js';

// tiempo del video final (ajustado a la voz) -> tiempo original del guion
function warp(tau) {
  if (tau < TIMEMAP[0][0]) return TIMEMAP[0][2];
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
    if (cur.length >= 3 || len > 15 || /[.,:?!…»]$/.test(w)) { groups.push(cur.join(' ')); cur = []; }
  }
  if (cur.length) groups.push(cur.join(' '));
  const total = groups.reduce((a, g) => a + g.length + 4, 0); let t = t0;
  const ghost = text.startsWith('«Meli');
  for (const g of groups) { const d = (t1 - t0) * (g.length + 4) / total; CHUNKS.push([t, t + d, g, ghost]); t += d; }
}
function drawSub(t) {
  const c = CHUNKS.find(([a, b]) => t >= a && t < b); if (!c) return;
  const raw = c[2].replace(/[«»—]/g, ''); const txt = raw.toUpperCase();
  const letters = raw.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, '');
  const shout = letters.length > 2 && letters === letters.toUpperCase();
  const pop = Math.min(1, (t - c[0]) * 10);
  ctx.save(); ctx.translate(W / 2, H * 0.72); const sc = 0.8 + 0.2 * pop + (shout ? 0.08 : 0); ctx.scale(sc, sc);
  ctx.font = `900 ${shout ? 70 : 62}px DejaVu Sans`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const words = txt.split(' '); const lines = []; let line = '';
  for (const w of words) { const test = line ? line + ' ' + w : w; if (ctx.measureText(test).width > W - 70 && line) { lines.push(line); line = w; } else line = test; }
  lines.push(line);
  lines.forEach((l, i) => {
    const y = (i - (lines.length - 1) / 2) * 76;
    ctx.lineWidth = 15; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round'; ctx.strokeText(l, 0, y);
    if (c[3]) { ctx.shadowColor = '#b680ff'; ctx.shadowBlur = 24; }
    ctx.fillStyle = c[3] ? '#e3ccff' : (shout ? '#ffe11a' : (/MELISA/.test(l) ? '#d9a8ff' : '#ffffff'));
    ctx.fillText(l, 0, y); ctx.shadowBlur = 0;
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
    o.scene = scene; o.camera = newCamera(s.fov || 48); built.set(s, o);
    for (const [k, v] of built) if (k.t1 <= s.t0) { v.scene.traverse((m) => m.geometry && m.geometry.dispose()); built.delete(k); }
  }
  return [s, built.get(s)];
}

window.DURATION = TIMEMAP[TIMEMAP.length - 1][1];
window.FPS = FPS;
window.renderFrame = (frame, quality = 0.9) => {
  const tau = frame / FPS;
  const t = warp(tau);
  const [s, o] = getShot(t);
  const lt = t - s.t0, d = s.t1 - s.t0;
  s.update(o, lt, d);
  renderer.render(o.scene, o.camera);
  // sacudida y zoom de golpe
  const post = s.post ? s.post(lt, d) : {};
  const sh = post.shake || 0, z = 1 + (post.zoom || 0) + (sh ? 0.04 : 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const dx = sh ? Math.sin(tau * 91) * sh : 0, dy = sh ? Math.cos(tau * 77) * sh : 0;
  ctx.save(); ctx.translate(W / 2 + dx, H / 2 + dy); ctx.scale(z, z); ctx.rotate(post.roll || 0);
  ctx.drawImage(renderer.domElement, -W / 2, -H / 2); ctx.restore();
  if (s.overlay) s.overlay(ctx, lt, d);
  drawSub(t);
  return out.toDataURL('image/jpeg', quality);
};
window.ready = (async () => {
  makeTextures();
  await loadSkins(['melisa', 'primo', 'rana', 'gatita', 'alcalde', 'bisabuelo', 'diablito', 'tele', 'azul', 'amarillo', 'bruja', 'rubio', 'gris', 'rosa', 'nube']);
  await document.fonts.load('62px "Noto Color Emoji"', '😈');
  await document.fonts.ready;
  return true;
})();
