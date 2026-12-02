// Efectos de emoción dibujados encima del cuadro (canvas 2D).
import { W, H, clamp, ease } from './engine.js';

const popScale = (lt, t0) => { const k = clamp((lt - t0) / 0.28); if (k <= 0) return 0; return ease(k) * (1 + 0.3 * Math.sin(k * Math.PI)); };

export function vignette(ctx, a = 0.6, color = '0,0,0') {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.75);
  g.addColorStop(0, `rgba(${color},0)`); g.addColorStop(1, `rgba(${color},${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
export function tint(ctx, rgba) { ctx.fillStyle = rgba; ctx.fillRect(0, 0, W, H); }
export function flash(ctx, lt, t0, dur = 0.35, color = '255,255,255') {
  const k = (lt - t0) / dur; if (k < 0 || k > 1) return;
  ctx.fillStyle = `rgba(${color},${(1 - k) * 0.85})`; ctx.fillRect(0, 0, W, H);
}
export function fadeIn(ctx, lt, dur = 0.3, color = '0,0,0') { const k = 1 - clamp(lt / dur); if (k > 0) { ctx.fillStyle = `rgba(${color},${k})`; ctx.fillRect(0, 0, W, H); } }
export function fadeOut(ctx, lt, d, dur = 0.3, color = '0,0,0') { const k = clamp((lt - (d - dur)) / dur); if (k > 0) { ctx.fillStyle = `rgba(${color},${k})`; ctx.fillRect(0, 0, W, H); } }
export function letterbox(ctx, k = 1) { const h = 90 * k; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, h); ctx.fillRect(0, H - h, W, h); }

// líneas de velocidad de manga
export function speedLines(ctx, lt, a = 0.8, color = '255,255,255') {
  ctx.save(); ctx.translate(W / 2, H * 0.42);
  const n = 46; let s = Math.floor(lt * 24) * 7 + 1;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + r() * 0.1, r0 = 260 + r() * 160, r1 = 900;
    ctx.strokeStyle = `rgba(${color},${a * (0.4 + r() * 0.6)})`; ctx.lineWidth = 2 + r() * 6;
    ctx.beginPath(); ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0); ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1); ctx.stroke();
  }
  ctx.restore();
}

// texto grande que "golpea" la pantalla
export function stamp(ctx, text, lt, t0, o = {}) {
  const k = popScale(lt, t0); if (k <= 0) return;
  if (o.until && lt > o.until) return;
  ctx.save(); ctx.translate(o.x ?? W / 2, o.y ?? H * 0.3); ctx.rotate(o.rot ?? -0.06); ctx.scale(k, k);
  const size = o.size || 96; ctx.font = `900 ${size}px DejaVu Sans`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lines = text.split('\n');
  lines.forEach((l, i) => {
    const y = (i - (lines.length - 1) / 2) * size * 1.1;
    ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.22; ctx.strokeStyle = o.stroke || '#000'; ctx.strokeText(l, 0, y);
    ctx.fillStyle = o.color || '#ff2a3a'; ctx.fillText(l, 0, y);
  });
  ctx.restore();
}

// emoji que salta (Noto Color Emoji)
export function emoji(ctx, ch, lt, t0, x, y, size = 110, o = {}) {
  const k = popScale(lt, t0); if (k <= 0) return; if (o.until && lt > o.until) return;
  ctx.save(); ctx.translate(x, y + Math.sin((lt - t0) * 6) * (o.bob ?? 8)); ctx.rotate(Math.sin((lt - t0) * 5) * (o.wiggle ?? 0.12)); ctx.scale(k, k);
  ctx.font = `${size}px "Noto Color Emoji"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, 0, 0);
  ctx.restore();
}

// globo de diálogo
export function bubble(ctx, text, lt, t0, x, y, o = {}) {
  const k = popScale(lt, t0); if (k <= 0) return; if (o.until && lt > o.until) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.globalAlpha = o.alpha ?? 1;
  const size = o.size || 44; ctx.font = `bold ${size}px DejaVu Sans`;
  const w = ctx.measureText(text).width + 50, h = size + 36;
  ctx.fillStyle = o.bg || '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 26); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-14, h / 2 - 3); ctx.lineTo(o.tail ?? 10, h / 2 + 30); ctx.lineTo(16, h / 2 - 3); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-14, h / 2); ctx.lineTo(o.tail ?? 10, h / 2 + 30); ctx.lineTo(16, h / 2); ctx.stroke();
  ctx.fillStyle = o.color || '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 2);
  ctx.restore();
}

// texto fantasma que flota (la voz del bosque)
export function ghostText(ctx, text, lt, t0, x, y, o = {}) {
  const k = clamp((lt - t0) / 0.6); if (k <= 0) return; const out = o.until ? clamp((o.until - lt) / 0.5) : 1;
  ctx.save(); ctx.globalAlpha = k * out * (0.7 + 0.3 * Math.sin(lt * 7));
  ctx.translate(x + Math.sin(lt * 1.7 + x) * 14, y - (lt - t0) * (o.rise ?? 18));
  ctx.font = `italic bold ${o.size || 58}px DejaVu Serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = o.glow || '#c9a0ff'; ctx.shadowBlur = 28; ctx.fillStyle = o.color || '#efe2ff'; ctx.fillText(text, 0, 0);
  ctx.restore();
}

// destellos (corazones, chispas) que suben
export function sparkles(ctx, lt, chars = ['✨', '💜'], n = 10, seed = 1, area = [0, W, H * 0.25, H * 0.65]) {
  let s = seed * 9973; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const x = area[0] + r() * (area[1] - area[0]), y0 = area[3], sp = 60 + r() * 80, off = r() * 3, sz = 34 + r() * 30;
    const k = ((lt + off) * sp) % (area[3] - area[2]);
    ctx.globalAlpha = clamp(1 - k / (area[3] - area[2])) * clamp(lt * 2);
    ctx.font = `${sz}px "Noto Color Emoji"`; ctx.fillText(chars[i % chars.length], x + Math.sin(lt * 2 + i) * 20, y0 - k);
  }
  ctx.restore();
}

// botón de suscribirse
export function subscribe(ctx, lt, t0, x = W / 2, y = H * 0.4) {
  const k = popScale(lt, t0); if (k <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  const pressed = lt - t0 > 1.2 && lt - t0 < 1.5;
  const w = 420, h = 110; ctx.fillStyle = pressed ? '#555' : '#e62117';
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 22); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '900 52px DejaVu Sans'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(lt - t0 > 1.35 ? 'SUSCRITO' : 'SUSCRÍBETE', 0, 3);
  ctx.font = '70px "Noto Color Emoji"'; ctx.fillText('🔔', w / 2 + 60, Math.sin(lt * 14) * 6);
  if (lt - t0 > 1.0) { ctx.font = '84px "Noto Color Emoji"'; ctx.fillText('👆', 40 - Math.max(0, 1.25 - (lt - t0)) * 120, 95); }
  ctx.restore();
}
