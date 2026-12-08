// Rasterize text with the pixel font (Press Start 2P, 8px grid) into a bitmap.
const cache = new Map();
let canvas = null, ctx = null;
export const FONT = '"PS2P"';

export async function loadFonts() {
  await document.fonts.load(`8px ${FONT}`, 'ABCÁÉÍÓÚÑ¿?¡!«»0123456789');
  await document.fonts.ready;
}

export function rasterText(text, px = 8) {
  const key = text + '|' + px;
  if (cache.has(key)) return cache.get(key);
  if (!canvas) { canvas = document.createElement('canvas'); ctx = canvas.getContext('2d', { willReadFrequently: true }); }
  ctx.font = `${px}px ${FONT}`;
  const tw = Math.ceil(ctx.measureText(text).width) + 2;
  const th = px + 6;
  canvas.width = tw; canvas.height = th;
  ctx.font = `${px}px ${FONT}`;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#fff';
  ctx.clearRect(0, 0, tw, th);
  ctx.fillText(text, 1, 3);
  const img = ctx.getImageData(0, 0, tw, th).data;
  let bits = new Uint8Array(tw * th);
  let x0 = tw, x1 = -1, y0 = th, y1 = -1;
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    if (img[(y * tw + x) * 4 + 3] > 110) { bits[y * tw + x] = 1; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (x1 < 0) { const r = { bits: new Uint8Array(1), w: 1, h: 1 }; cache.set(key, r); return r; }
  // keep a consistent vertical box (cap height + accents) so words share a baseline
  const Y0 = 2, Y1 = 10;
  const w = x1 - x0 + 1, h = Y1 - Y0;
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = bits[(y + Y0) * tw + (x + x0)];
  const r = { bits: out, w, h };
  cache.set(key, r);
  return r;
}

export function asciiDump(text) {
  const { bits, w, h } = rasterText(text);
  let s = '';
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) s += bits[y * w + x] ? '#' : '.'; s += '\n'; }
  return s;
}
