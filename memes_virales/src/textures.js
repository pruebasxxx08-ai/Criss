// Texturas pixel-art procedurales (originales): bloques, skins de NPCs, armadura, hacha.
import * as THREE from 'three';
import { mulberry32, clamp } from './util.js';

export function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const hex = (h) => { const v = parseInt(h.replace('#', ''), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c, k) => [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)];
function ramp(cols, t) {
  t = clamp(t, 0, 0.9999) * (cols.length - 1);
  const i = Math.floor(t);
  return mix(cols[i], cols[i + 1], t - i);
}
// ruido de valor 2D periódico (para tiles)
function vnoise(rng, size) {
  const g = []; for (let i = 0; i < size * size; i++) g.push(rng());
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const at = (a, b) => g[((b % size + size) % size) * size + ((a % size + size) % size)];
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
}

class PixelImage {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  set(x, y, c, a = 255) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a;
  }
  get(x, y) { const i = (y * this.w + x) * 4; return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]]; }
  fill(x0, y0, w, h, fn) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const r = fn(x - x0, y - y0, x, y); if (r) this.set(x, y, r, r[3] ?? 255); } }
  toCanvas() { const c = makeCanvas(this.w, this.h); const ctx = c.getContext('2d'); ctx.putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return c; }
}
export { PixelImage, paintBox, boxRegions, ramp, hex, mix, shade, vnoise };

// ===================== BLOQUES (16x16) =====================
const T = 16;
function tileStoneBricks(rng, pal) {
  const im = new PixelImage(T, T);
  const n = vnoise(rng, 8);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const row = Math.floor(y / 4); const off = (row % 2) * 4;
    const bx = (x + off) % 8, by = y % 4;
    let c;
    if (by === 3 || bx === 7) c = pal[0];
    else {
      let t = 0.45 + (n(x * 0.9, y * 0.9) - 0.5) * 0.5 + (rng() - 0.5) * 0.18;
      if (by === 0 || bx === 0) t += 0.22;
      if (by === 2 && bx > 0) t -= 0.08;
      const brickId = Math.floor((x + off) / 8) + row * 3;
      t += (((brickId * 7919) % 13) / 13 - 0.5) * 0.18;
      c = ramp(pal.slice(1), t);
    }
    im.set(x, y, c);
  }
  // grietas
  for (let k = 0; k < 2; k++) { let x = Math.floor(rng() * 16), y = Math.floor(rng() * 16); for (let s = 0; s < 3; s++) { im.set(x, y, shade(pal[1], 0.8)); x += rng() < 0.5 ? 1 : 0; y += 1; } }
  return im;
}
function tileWallPlanks(rng, pal) {
  // panel vertical oscuro (pared de fondo azul noche)
  const im = new PixelImage(T, T);
  const n = vnoise(rng, 4);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const col = Math.floor(x / 4); const bx = x % 4;
    let t = 0.5 + (n(col * 2.3, y * 0.25) - 0.5) * 0.6 + (rng() - 0.5) * 0.12;
    if (bx === 0) t -= 0.35; if (bx === 1) t += 0.18;
    if ((y + col * 5) % 16 === 0) t -= 0.25;
    im.set(x, y, ramp(pal, t));
  }
  return im;
}
function tileCobble(rng, pal) {
  const im = new PixelImage(T, T);
  const pts = []; for (let i = 0; i < 9; i++) pts.push([rng() * 16, rng() * 16, rng()]);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let d1 = 99, d2 = 99, id = 0;
    for (let i = 0; i < pts.length; i++) for (let ox = -16; ox <= 16; ox += 16) for (let oy = -16; oy <= 16; oy += 16) {
      const dx = x + 0.5 - pts[i][0] - ox, dy = y + 0.5 - pts[i][1] - oy; const d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; d1 = d; id = i; } else if (d < d2) d2 = d;
    }
    let c;
    if (d2 - d1 < 1.1) c = pal[0];
    else { let t = 0.3 + pts[id][2] * 0.5 + (rng() - 0.5) * 0.15 - d1 * 0.03; c = ramp(pal.slice(1), t); }
    im.set(x, y, c);
  }
  return im;
}
function tileNoise(rng, pal, amt = 0.35, base = 0.5) {
  const im = new PixelImage(T, T); const n = vnoise(rng, 8);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) im.set(x, y, ramp(pal, base + (n(x * 0.8, y * 0.8) - 0.5) * amt + (rng() - 0.5) * amt));
  return im;
}
function tileGrassSide(rng, grass, dirt) {
  const im = tileNoise(rng, dirt, 0.4);
  for (let x = 0; x < T; x++) { const h = 2 + Math.floor(rng() * 3); for (let y = 0; y < h; y++) im.set(x, y, ramp(grass, 0.35 + rng() * 0.4 - y * 0.08)); }
  return im;
}
function tilePlanks(rng, pal) {
  const im = new PixelImage(T, T); const n = vnoise(rng, 8);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const row = Math.floor(y / 4), by = y % 4; const seam = (row % 2 ? 11 : 4);
    let t = 0.55 + (n(x * 0.35, row * 3.1) - 0.5) * 0.5 + (rng() - 0.5) * 0.1;
    if (by === 3) t -= 0.4; if (by === 0) t += 0.12; if (x === seam) t -= 0.35;
    im.set(x, y, ramp(pal, t));
  }
  return im;
}
function tileLog(rng, pal) {
  const im = new PixelImage(T, T); const n = vnoise(rng, 8);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let t = 0.5 + (n(x * 1.3, y * 0.18) - 0.5) * 0.9 + (rng() - 0.5) * 0.12;
    if (x % 4 === 0 && rng() < 0.7) t -= 0.25;
    im.set(x, y, ramp(pal, t));
  }
  return im;
}
function tilePlaster(rng, pal) {
  const im = tileNoise(rng, pal, 0.18, 0.55);
  return im;
}
function tileRoof(rng, pal) {
  const im = new PixelImage(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const row = Math.floor(y / 4), by = y % 4; const off = (row % 2) * 2; const bx = (x + off) % 4;
    let t = 0.55 - by * 0.12 + (rng() - 0.5) * 0.15; if (bx === 3) t -= 0.25; if (by === 3) t -= 0.25;
    im.set(x, y, ramp(pal, t));
  }
  return im;
}
function tileWindow(rng) {
  const im = new PixelImage(T, T);
  const frame = [hex('#5b4126'), hex('#7a5a36')];
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const edge = x < 2 || x > 13 || y < 2 || y > 13 || x === 7 || x === 8 || y === 7 || y === 8;
    if (edge) im.set(x, y, mix(frame[0], frame[1], (x + y) % 3 === 0 ? 1 : 0.3));
    else {
      const refl = (x - y > 3 && x - y < 7) ? 0.35 : 0;
      im.set(x, y, mix(hex('#1c2c4a'), hex('#9fc4e8'), 0.15 + refl + (y < 7 ? 0.1 : 0)));
    }
  }
  return im;
}
function tileWindowLit(rng) {
  const im = tileWindow(rng);
  for (let y = 2; y < 14; y++) for (let x = 2; x < 14; x++) { if (x === 7 || x === 8 || y === 7 || y === 8) continue; im.set(x, y, mix(hex('#ffcf7a'), hex('#fff1c4'), rng() * 0.4)); }
  return im;
}
function tileWool(rng, pal) {
  const im = new PixelImage(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let t = 0.5 + (rng() - 0.5) * 0.25 + (((x * 3 + y * 5) % 7) / 7 - 0.5) * 0.15;
    im.set(x, y, ramp(pal, t));
  }
  return im;
}
function tileCarpetEdge(rng, red, gold) {
  const im = tileWool(rng, red);
  for (let x = 0; x < T; x++) { im.set(x, 0, ramp(gold, 0.7)); im.set(x, 1, ramp(gold, 0.4)); im.set(x, 15, ramp(gold, 0.7)); im.set(x, 14, ramp(gold, 0.4)); }
  return im;
}
function tileGold(rng, pal) {
  const im = new PixelImage(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let t = 0.55 + (rng() - 0.5) * 0.12;
    if (x === 0 || y === 0) t += 0.3; if (x === 15 || y === 15) t -= 0.3;
    if ((x + y) % 11 === 0) t += 0.15;
    im.set(x, y, ramp(pal, t));
  }
  return im;
}
function tileBanner(rng) {
  const im = new PixelImage(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let c = mix(hex('#7a1020'), hex('#a31a2a'), rng() * 0.3);
    if (x === 0 || x === 15) c = hex('#c9a227');
    const cx = x - 7.5, cy = y - 7;
    if (Math.abs(cx) + Math.abs(cy) < 4) c = mix(hex('#e8c050'), hex('#fff0a0'), 0.3);
    im.set(x, y, c);
  }
  return im;
}
function tileSand(rng) { return tileNoise(rng, [hex('#c9b27a'), hex('#dcc890'), hex('#ead9a6')], 0.3); }
function tileCloud(rng) { return tileNoise(rng, [hex('#e8eef5'), hex('#f6f9fc'), hex('#ffffff')], 0.12, 0.6); }
function tileLantern(rng) {
  const im = new PixelImage(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const d = Math.hypot(x - 7.5, y - 7.5);
    im.set(x, y, mix(hex('#ffd27a'), hex('#fff6dc'), clamp(1 - d / 8, 0, 1)));
  }
  return im;
}

// ---------- Bloques navideños / escuela ----------
function tileSnow(rng, specks = null) {
  const im = tileNoise(rng, [hex('#b9c8dc'), hex('#d4dfec'), hex('#e8eff7'), hex('#f7fafd')], 0.32, 0.64);
  for (let i = 0; i < 6; i++) im.set(Math.floor(rng() * 16), Math.floor(rng() * 16), hex('#ffffff'));
  if (specks) for (let i = 0; i < 18; i++) im.set(Math.floor(rng() * 16), Math.floor(rng() * 16), ramp(specks, rng()));
  return im;
}
function tileSnowSide(rng, under) {
  const im = tileNoise(rng, under, 0.4);
  const snow = [hex('#c3d0e2'), hex('#e3ebf5'), hex('#ffffff')];
  for (let x = 0; x < T; x++) { const h = 3 + Math.floor(rng() * 3); for (let y = 0; y < h; y++) im.set(x, y, ramp(snow, 0.75 - y * 0.12 + (rng() - 0.5) * 0.2)); }
  return im;
}
function tileIce(rng) {
  const im = new PixelImage(T, T);
  const pal = [hex('#6fa3d6'), hex('#8fbbe6'), hex('#acd0f0'), hex('#d4e9fb')];
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let t = 0.5 + (rng() - 0.5) * 0.12 + (((x + y * 2) % 13) < 2 ? 0.35 : 0) - (((x * 2 - y) % 17 + 17) % 17 < 1 ? 0.3 : 0);
    im.set(x, y, ramp(pal, t));
  }
  return im;
}
function tileWainscot(rng, pal, trim) {
  const im = tileNoise(rng, pal, 0.14, 0.55);
  for (let x = 0; x < T; x++) { im.set(x, 0, ramp(trim, 0.7)); im.set(x, 1, ramp(trim, 0.4)); }
  for (let y = 2; y < T; y++) if (y % 8 === 2) for (let x = 0; x < T; x++) im.set(x, y, shade(ramp(pal, 0.5), 0.9));
  return im;
}
function tileChalk(rng) {
  const im = tileNoise(rng, [hex('#1d3328'), hex('#243d30'), hex('#2b4738')], 0.3, 0.5);
  for (let i = 0; i < 4; i++) { const x = Math.floor(rng() * 14), y = Math.floor(rng() * 16); im.set(x, y, hex('#4f6a5c')); im.set(x + 1, y, hex('#3f5a4c')); }
  return im;
}
function tileBricks(rng, pal, mortar) {
  const im = new PixelImage(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const row = Math.floor(y / 4); const off = (row % 2) * 4; const bx = (x + off) % 8, by = y % 4;
    if (by === 3 || bx === 7) { im.set(x, y, mix(mortar, shade(mortar, 0.85), rng())); continue; }
    const id = Math.floor((x + off) / 8) + row * 3;
    let t = 0.5 + (((id * 7919) % 11) / 11 - 0.5) * 0.35 + (rng() - 0.5) * 0.15 + (by === 0 ? 0.1 : 0);
    im.set(x, y, ramp(pal, t));
  }
  return im;
}
function tileChecker(rng, a, b) {
  const im = new PixelImage(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const c = ((x >> 3) + (y >> 3)) % 2 ? a : b;
    im.set(x, y, shade(c, 0.94 + rng() * 0.08 - ((x % 8 === 0 || y % 8 === 0) ? 0.06 : 0)));
  }
  return im;
}
function tileLeaves(rng, pal, snowTop = false) {
  const im = new PixelImage(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let t = 0.45 + (rng() - 0.5) * 0.7; if ((x * 7 + y * 3) % 5 === 0) t -= 0.3;
    im.set(x, y, ramp(pal, t));
  }
  if (snowTop) for (let x = 0; x < T; x++) { const h = 2 + Math.floor(rng() * 3); for (let y = 0; y < h; y++) im.set(x, y, mix(hex('#dfe8f3'), hex('#ffffff'), rng())); }
  return im;
}
function tileLocker(rng) {
  const im = new PixelImage(T, T);
  const pal = [hex('#2c4a74'), hex('#36598a'), hex('#4068a0'), hex('#5079b4')];
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let t = 0.55 + (rng() - 0.5) * 0.08;
    if (x === 0 || x === 8) t = 0.05; if (x === 1 || x === 9) t = 0.9;
    if ((y === 2 || y === 4) && ((x > 2 && x < 7) || (x > 10 && x < 15))) t = 0.1;
    im.set(x, y, ramp(pal, t));
  }
  for (const hx of [6, 14]) { im.set(hx, 8, hex('#c8ccd4')); im.set(hx, 9, hex('#9aa0aa')); }
  return im;
}
function tileLamp(rng) {
  const im = new PixelImage(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const edge = x === 0 || y === 0 || x === 15 || y === 15 || x === 7 || x === 8;
    im.set(x, y, edge ? hex('#c8ccd2') : mix(hex('#f6f2e6'), hex('#ffffff'), rng() * 0.5));
  }
  return im;
}
function tileTrim(rng) { return tileNoise(rng, [hex('#d8d4cc'), hex('#ebe8e2'), hex('#f8f6f2')], 0.12, 0.6); }

export const BLOCKS = {}; // nombre -> {top, side, bottom} índices de tile
export function buildAtlas(seed = 7) {
  const rng = mulberry32(seed);
  const tiles = [];
  const add = (name, im) => { tiles.push({ name, im }); return tiles.length - 1; };
  const stonePal = [hex('#2a313d'), hex('#4a5466'), hex('#5c677a'), hex('#717d91'), hex('#8893a6')];
  const darkPal = [hex('#151b28'), hex('#1e2638'), hex('#283249'), hex('#323e58'), hex('#3d4a67')];
  const cobblePal = [hex('#3b3f45'), hex('#5f646c'), hex('#767c85'), hex('#8e949c'), hex('#a5aab1')];
  const grassPal = [hex('#3f7a2c'), hex('#4f9436'), hex('#62ab41'), hex('#79c04f')];
  const dirtPal = [hex('#5a3d26'), hex('#6e4b2f'), hex('#7f5a3a'), hex('#946b47')];
  const plankPal = [hex('#5c4326'), hex('#7d5c34'), hex('#9b7645'), hex('#b38a55')];
  const logPal = [hex('#3a2a19'), hex('#4f3a23'), hex('#634a2e'), hex('#77593a')];
  const plasterPal = [hex('#cfc3ad'), hex('#e0d6c2'), hex('#efe7d6'), hex('#f8f2e6')];
  const roofPal = [hex('#5c2416'), hex('#8a3a22'), hex('#ad4f2c'), hex('#c8673a')];
  const redPal = [hex('#5c0b14'), hex('#8a1420'), hex('#a81d2b'), hex('#c22a38')];
  const goldPal = [hex('#8a5a10'), hex('#c08a1e'), hex('#e6b532'), hex('#ffe27a'), hex('#fff6c8')];
  const wallStone = add('stoneBricks', tileStoneBricks(rng, stonePal));
  const darkWall = add('darkWall', tileWallPlanks(rng, darkPal));
  const darkBricks = add('darkBricks', tileStoneBricks(rng, [hex('#141925'), hex('#252e40'), hex('#2f3a50'), hex('#3a4660'), hex('#465370')]));
  const cobble = add('cobble', tileCobble(rng, cobblePal));
  const grassTop = add('grassTop', tileNoise(rng, grassPal, 0.45));
  const grassSide = add('grassSide', tileGrassSide(rng, grassPal, dirtPal));
  const dirt = add('dirt', tileNoise(rng, dirtPal, 0.45));
  const planks = add('planks', tilePlanks(rng, plankPal));
  const log = add('log', tileLog(rng, logPal));
  const plaster = add('plaster', tilePlaster(rng, plasterPal));
  const roof = add('roof', tileRoof(rng, roofPal));
  const win = add('window', tileWindow(rng));
  const winLit = add('windowLit', tileWindowLit(rng));
  const wool = add('redWool', tileWool(rng, redPal));
  const carpet = add('carpet', tileCarpetEdge(rng, redPal, goldPal));
  const gold = add('gold', tileGold(rng, goldPal));
  const banner = add('banner', tileBanner(rng));
  const sand = add('sand', tileSand(rng));
  const cloud = add('cloud', tileCloud(rng));
  const lantern = add('lantern', tileLantern(rng));
  const warmStone = add('warmStone', tileStoneBricks(rng, [hex('#6b5a48'), hex('#a8927a'), hex('#bba58c'), hex('#cdb89e'), hex('#ddcab0')]));
  const smooth = add('smoothStone', tileNoise(rng, [hex('#7d828a'), hex('#8d939b'), hex('#9ca2aa')], 0.12));
  Object.assign(BLOCKS, {
    stoneBricks: { all: wallStone }, darkWall: { all: darkWall }, darkBricks: { all: darkBricks },
    cobble: { all: cobble }, grass: { top: grassTop, side: grassSide, bottom: dirt }, dirt: { all: dirt },
    planks: { all: planks }, log: { all: log, top: planks }, plaster: { all: plaster }, roof: { all: roof },
    window: { all: win }, windowLit: { all: winLit }, redWool: { all: wool }, carpet: { all: carpet, side: wool },
    gold: { all: gold }, banner: { all: banner }, sand: { all: sand }, cloud: { all: cloud }, lantern: { all: lantern, emissive: true },
    warmStone: { all: warmStone }, smoothStone: { all: smooth },
  });
  // --- navidad / escuela (agregados al final: no cambian los bloques anteriores) ---
  const snow = add('snow', tileSnow(rng));
  const snowSide = add('snowSide', tileSnowSide(rng, dirtPal));
  const ice = add('ice', tileIce(rng));
  const wallCream = add('wallCream', tileNoise(rng, [hex('#d8c9a4'), hex('#e6d9b8'), hex('#f0e6cc')], 0.12, 0.55));
  const wallMint = add('wallMint', tileWainscot(rng, [hex('#6f9a86'), hex('#7fab96'), hex('#8fbba5')], [hex('#e8e2d2'), hex('#fffaf0')]));
  const chalk = add('chalkboard', tileChalk(rng));
  const bricksRed = add('bricksRed', tileBricks(rng, [hex('#7a2a1e'), hex('#963626'), hex('#ad4630'), hex('#c25a3e')], hex('#c9bfae')));
  const checker = add('tileFloor', tileChecker(rng, hex('#d9d2c2'), hex('#9a9488')));
  const pinePal = [hex('#123322'), hex('#1b4a2f'), hex('#24603c'), hex('#2f7448')];
  const pine = add('pine', tileLeaves(rng, pinePal));
  const pineSnow = add('pineSnow', tileLeaves(rng, pinePal, true));
  const locker = add('locker', tileLocker(rng));
  const lamp = add('lampPanel', tileLamp(rng));
  const greenWool = add('greenWool', tileWool(rng, [hex('#174a24'), hex('#1f6331'), hex('#29783d'), hex('#348d4a')]));
  const whiteWool = add('whiteWool', tileWool(rng, [hex('#c8ccd2'), hex('#dfe2e6'), hex('#eff1f3'), hex('#ffffff')]));
  const trim = add('trim', tileTrim(rng));
  const darkPlanks = add('darkPlanks', tilePlanks(rng, [hex('#3a2616'), hex('#4f3520'), hex('#63452a'), hex('#775735')]));
  Object.assign(BLOCKS, {
    snow: { all: snow }, snowGrass: { top: snow, side: snowSide, bottom: dirt }, ice: { all: ice },
    wallCream: { all: wallCream }, wallMint: { all: wallMint }, chalkboard: { all: chalk }, bricksRed: { all: bricksRed },
    tileFloor: { all: checker }, pine: { all: pine }, pineSnow: { top: pineSnow, side: pine, bottom: pine },
    locker: { all: locker }, lampPanel: { all: lamp, emissive: true }, greenWool: { all: greenWool }, whiteWool: { all: whiteWool },
    trim: { all: trim }, darkPlanks: { all: darkPlanks }, roofSnow: { top: snow, side: roof, bottom: roof },
    plasterSnow: { top: snow, side: plaster, bottom: plaster }, bricksSnow: { top: snow, side: bricksRed, bottom: bricksRed },
  });
  const cols = 8, rows = Math.ceil(tiles.length / cols);
  const atlas = new PixelImage(cols * T, Math.max(rows, 4) * T);
  tiles.forEach((t, i) => {
    const ox = (i % cols) * T, oy = Math.floor(i / cols) * T;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const p = t.im.get(x, y); atlas.set(ox + x, oy + y, p, p[3]); }
  });
  const canvas = atlas.toCanvas();
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return { texture: tex, canvas, cols, rows: Math.max(rows, 4), tile: T, count: tiles.length };
}

// ===================== SKINS DE NPCs (64x64, formato estándar) =====================
// Helpers para pintar cajas de skin
function boxRegions(u, v, w, h, d) {
  return {
    top: [u + d, v, w, d], bottom: [u + d + w, v, w, d],
    right: [u, v + d, d, h], front: [u + d, v + d, w, h], left: [u + d + w, v + d, d, h], back: [u + 2 * d + w, v + d, w, h],
  };
}
function paintBox(im, u, v, w, h, d, fn) {
  const R = boxRegions(u, v, w, h, d);
  for (const face of Object.keys(R)) {
    const [x0, y0, fw, fh] = R[face];
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const c = fn(face, x, y, fw, fh);
      if (c) im.set(x0 + x, y0 + y, c, c[3] ?? 255);
    }
  }
}

export function kingSkin(seed = 3) {
  const rng = mulberry32(seed);
  const im = new PixelImage(64, 64);
  const skin = [hex('#c98d6a'), hex('#e0a884'), hex('#efbf9c')];
  const beard = [hex('#b9b9b9'), hex('#d8d8d8'), hex('#f2f2f2')];
  const red = [hex('#5e0d16'), hex('#8c1623'), hex('#b02233'), hex('#cc3344')];
  const fur = [hex('#d9d4c8'), hex('#f2efe8'), hex('#ffffff')];
  const gold = [hex('#9a6a14'), hex('#d9a531'), hex('#ffd862')];
  const n = () => (rng() - 0.5) * 0.15;
  // cabeza
  paintBox(im, 0, 0, 8, 8, 8, (f, x, y) => {
    if (f === 'top') return ramp(beard, 0.5 + n());
    if (f === 'bottom') return ramp(beard, 0.4 + n());
    if (f === 'front') {
      if (y <= 1) return ramp(beard, 0.6 + n());
      if (y === 2) return (x === 1 || x === 2 || x === 5 || x === 6) ? ramp(beard, 0.35) : ramp(skin, 0.5 + n());
      if (y === 3) { if (x === 2 || x === 5) return hex('#ffffff'); if (x === 1 || x === 6) return hex('#2a3a6a'); return ramp(skin, 0.55 + n()); }
      if (y === 4) return (x === 3 || x === 4) ? ramp(skin, 0.3) : ramp(skin, 0.55 + n());
      if (y === 5) return (x >= 1 && x <= 6) ? ramp(beard, 0.5 + n()) : ramp(beard, 0.3);
      if (y >= 6) return (y === 6 && (x === 3 || x === 4)) ? hex('#6a2a2a') : ramp(beard, 0.55 + n() + (y - 6) * 0.1);
      return ramp(skin, 0.5);
    }
    if (f === 'back') return ramp(beard, 0.45 + n());
    // lados
    if (y <= 2) return ramp(beard, 0.5 + n());
    if (y >= 5 && (f === 'right' ? x >= 5 : x <= 2)) return ramp(beard, 0.5 + n());
    return (y > 2 && y < 6 && (f === 'right' ? x < 3 : x > 4)) ? ramp(beard, 0.45 + n()) : ramp(skin, 0.45 + n());
  });
  // cuerpo: túnica roja con armiño
  paintBox(im, 16, 16, 8, 12, 4, (f, x, y, w) => {
    if (f === 'front') {
      if (x === 3 || x === 4) return ramp(fur, 0.6 + n());
      if (y === 7) return ramp(gold, 0.6 + n());
      if (y < 3 && (x < 2 || x > 5)) return ramp(fur, 0.6 + ((x + y) % 3 === 0 ? -0.6 : 0));
      return ramp(red, 0.5 + n());
    }
    if (f === 'back') return y < 3 ? ramp(fur, 0.6 + ((x + y) % 3 === 0 ? -0.6 : 0)) : ramp(red, 0.45 + n());
    return ramp(red, 0.45 + n());
  });
  const armFn = (f, x, y) => (y >= 10 ? ramp(fur, 0.6 + n()) : y >= 11 ? ramp(skin, 0.5) : ramp(red, 0.45 + n()));
  paintBox(im, 40, 16, 4, 12, 4, armFn);
  paintBox(im, 32, 48, 4, 12, 4, armFn);
  // manos (base de la manga)
  paintBox(im, 40, 16, 4, 12, 4, (f, x, y) => (f === 'bottom' ? ramp(skin, 0.5) : null));
  paintBox(im, 32, 48, 4, 12, 4, (f, x, y) => (f === 'bottom' ? ramp(skin, 0.5) : null));
  const legFn = (f, x, y) => (y >= 10 ? hex('#2a1a10') : ramp(red, 0.35 + n()));
  paintBox(im, 0, 16, 4, 12, 4, legFn);
  paintBox(im, 16, 48, 4, 12, 4, legFn);
  return im.toCanvas();
}

export function demonSkin(seed = 5) {
  const rng = mulberry32(seed);
  const im = new PixelImage(64, 64);
  const red = [hex('#3d0710'), hex('#6e0f1f'), hex('#9c1830'), hex('#c42a44'), hex('#e04a60')];
  const dark = [hex('#1a0408'), hex('#2e0810')];
  const eye = hex('#ffe066');
  const n = () => (rng() - 0.5) * 0.2;
  const pattern = (x, y) => ((x * 5 + y * 3) % 9 === 0 ? -0.25 : 0);
  paintBox(im, 0, 0, 8, 8, 8, (f, x, y) => {
    if (f === 'front') {
      if (y === 3 && (x === 1 || x === 2 || x === 5 || x === 6)) return eye;
      if (y === 2 && (x === 1 || x === 6)) return ramp(dark, 0.5);
      if (y === 2 && (x === 2 || x === 5)) return ramp(red, 0.15);
      if (y === 6 && x >= 2 && x <= 5) return x % 2 ? hex('#f0e6d8') : hex('#1a0408');
      if (y === 5 && x >= 2 && x <= 5) return ramp(dark, 0.4);
      return ramp(red, 0.5 + n() + pattern(x, y) + (y === 4 && (x === 3 || x === 4) ? -0.2 : 0));
    }
    return ramp(red, 0.4 + n() + pattern(x, y));
  });
  paintBox(im, 16, 16, 8, 12, 4, (f, x, y) => {
    if (f === 'front') {
      const d = Math.hypot(x - 3.5, y - 4.5);
      if (d < 1.6) return hex('#6a3aa8');
      if (d < 2.6) return ramp([hex('#888892'), hex('#c8c8d2')], (x + y) % 2 ? 0.8 : 0.3);
      if (y >= 9 && (x + y) % 2 === 0) return ramp(red, 0.25);
    }
    return ramp(red, 0.45 + n() + pattern(x, y) + (y > 6 ? -0.08 : 0));
  });
  const limb = (f, x, y) => (y >= 10 ? ramp(dark, 0.6 + n()) : ramp(red, 0.45 + n() + pattern(x, y)));
  paintBox(im, 40, 16, 4, 12, 4, limb); paintBox(im, 32, 48, 4, 12, 4, limb);
  paintBox(im, 0, 16, 4, 12, 4, limb); paintBox(im, 16, 48, 4, 12, 4, limb);
  return im.toCanvas();
}

export function knightSkin(seed = 9) {
  const rng = mulberry32(seed);
  const im = new PixelImage(64, 64);
  const skin = [hex('#d9a888'), hex('#ecc0a2'), hex('#f6d4bb')];
  const hair = [hex('#9aa0aa'), hex('#c4c9d1'), hex('#e6e9ee'), hex('#ffffff')];
  const armor = [hex('#1d2230'), hex('#2c3346'), hex('#3c4560'), hex('#56618a')];
  const n = () => (rng() - 0.5) * 0.18;
  paintBox(im, 0, 0, 8, 8, 8, (f, x, y) => {
    if (f === 'front') {
      if (y <= 1) return ramp(hair, 0.6 + n());
      if (y === 2 && (x < 2 || x > 5 || x === 3)) return ramp(hair, 0.55 + n());
      if (y === 3) { if (x === 1 || x === 5) return hex('#ffffff'); if (x === 2 || x === 6) return hex('#3a7a8a'); }
      if (y === 6 && (x === 3 || x === 4)) return hex('#a86a5a');
      return ramp(skin, 0.5 + n());
    }
    if (f === 'right' || f === 'left') return y < 5 ? ramp(hair, 0.5 + n()) : ramp(skin, 0.45);
    return ramp(hair, 0.5 + n());
  });
  // pelo largo (overlay)
  paintBox(im, 32, 0, 8, 8, 8, (f, x, y) => {
    if (f === 'front') return (y <= 1 || (y <= 3 && (x === 0 || x === 7 || x === 2))) ? ramp(hair, 0.7 + n()) : null;
    if (f === 'top') return ramp(hair, 0.75 + n());
    if (f === 'bottom') return null;
    return (rng() < 0.85 || y < 4) ? ramp(hair, 0.55 + n()) : null;
  });
  const body = (f, x, y) => ramp(armor, 0.45 + n() + (y % 4 === 0 ? 0.25 : 0) + (f === 'front' && (x === 3 || x === 4) ? 0.15 : 0));
  paintBox(im, 16, 16, 8, 12, 4, body);
  const limb = (f, x, y) => ramp(armor, 0.4 + n() + (y === 0 ? 0.3 : 0) + (y === 6 ? 0.25 : 0));
  paintBox(im, 40, 16, 4, 12, 4, limb); paintBox(im, 32, 48, 4, 12, 4, limb);
  paintBox(im, 0, 16, 4, 12, 4, limb); paintBox(im, 16, 48, 4, 12, 4, limb);
  return im.toCanvas();
}

// Armadura dorada (formato skin, el rig la infla). Sin casco para que se vea la cara.
export function goldArmorSkin(seed = 11, slim = true) {
  const rng = mulberry32(seed);
  const im = new PixelImage(64, 64);
  const em = new PixelImage(64, 64);
  const G = [hex('#6e4508'), hex('#a8701a'), hex('#d6a02c'), hex('#f2c94a'), hex('#ffe58a'), hex('#fff7d0')];
  const n = () => (rng() - 0.5) * 0.08;
  // pecho
  paintBox(im, 16, 16, 8, 12, 4, (f, x, y, w, h) => {
    let t = 0.55 + n();
    if (f === 'front') {
      const cx = x - 3.5;
      if (y <= 1) t = 0.75; // cuello
      if (y >= 2 && y <= 6) t = 0.62 + (Math.abs(cx) < 1 ? 0.18 : 0) - Math.abs(cx) * 0.03 + (y === 2 ? 0.15 : 0);
      if (y === 7 || y === 8) t = 0.35; // cinturón
      if ((y === 7 || y === 8) && (x === 3 || x === 4)) t = 0.9;
      if (y >= 9) t = (x % 2 === 0 ? 0.5 : 0.38) + n();
      if (Math.abs(cx) < 1.2 && y >= 3 && y <= 5) { em.set(16 + 4 + x, 16 + 4 + y, hex('#ff5030')); return hex('#d4202a'); }
      if (x === 0 || x === w - 1) t -= 0.2;
    } else if (f === 'back') {
      t = 0.5 + (y === 7 || y === 8 ? -0.18 : 0) + (x === 0 || x === w - 1 ? -0.15 : 0) + n();
    } else if (f === 'top') t = 0.78; else if (f === 'bottom') t = 0.3;
    else t = 0.45 + (y === 7 || y === 8 ? -0.15 : 0) + n();
    return ramp(G, t);
  });
  const aw = slim ? 3 : 4;
  const armFn = (f, x, y, w, h) => {
    if (f === 'top') return ramp(G, 0.8);
    if (y <= 3) return ramp(G, 0.66 + (y === 0 ? 0.2 : 0) - (y === 3 ? 0.25 : 0) + n()); // hombrera
    if (y >= 4 && y <= 6) return null; // brazo descubierto
    if (y >= 7) return ramp(G, 0.55 + (y === 7 ? 0.25 : 0) + (y === 11 ? -0.2 : 0) + n()); // guantelete
    return null;
  };
  paintBox(im, 40, 16, aw, 12, 4, armFn);
  paintBox(im, 32, 48, aw, 12, 4, armFn);
  const legFn = (f, x, y) => {
    if (f === 'top') return null;
    if (y <= 4) return ramp(G, 0.5 + (y === 0 ? 0.15 : 0) + n());
    if (y === 5 || y === 6) return ramp(G, 0.72 + n()); // rodillera
    if (y >= 8) return ramp(G, 0.48 + (y === 8 ? 0.2 : 0) + n()); // grebas
    return null;
  };
  paintBox(im, 0, 16, 4, 12, 4, legFn);
  paintBox(im, 16, 48, 4, 12, 4, legFn);
  return { canvas: im.toCanvas(), emissive: em.toCanvas() };
}

// ===================== HACHA DORADA (sprite 32x32 para extruir) =====================
export function axeSprite() {
  const S = 32;
  const im = new PixelImage(S, S);
  const gold = [hex('#7a4c0c'), hex('#b07a1c'), hex('#dca633'), hex('#f6cf55'), hex('#fff0a6')];
  const steel = [hex('#8a6a20'), hex('#e8c25a'), hex('#fff3c0'), hex('#ffffff')];
  const wood = [hex('#3a2010'), hex('#5a3418'), hex('#7a4a22')];
  // mango diagonal: de (4,30) a (22,8)
  for (let i = 0; i <= 26; i++) {
    const x = Math.round(4 + i * 0.7), y = Math.round(30 - i * 0.85);
    const isGrip = i < 9;
    const c = isGrip ? ramp(wood, (i % 3) / 3 + 0.2) : ramp(gold, 0.45 + (i % 4 === 0 ? 0.3 : 0));
    im.set(x, y, c); im.set(x + 1, y, shade(c, 0.8));
    if (i % 5 === 2 && !isGrip) { im.set(x - 1, y, ramp(gold, 0.85)); im.set(x + 2, y, ramp(gold, 0.85)); }
  }
  // pomo
  im.set(3, 30, ramp(gold, 0.8)); im.set(4, 31, ramp(gold, 0.6)); im.set(3, 31, ramp(gold, 0.4)); im.set(5, 31, ramp(gold, 0.5));
  // cabeza: anillo central
  const hx = 21, hy = 10;
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
    const d = Math.hypot(x, y);
    if (d <= 3.2) im.set(hx + x, hy + y, d < 1.3 ? hex('#ff6a2a') : ramp(gold, 0.85 - d * 0.12));
  }
  // hoja en media luna grande (lado derecho-superior)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - 17, dy = y - 15;
    const r = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    // media luna: anillo entre 9 y 14.5 de radio, ángulos -110..20 grados
    if (r > 9.5 && r < 15.2 && ang > -2.05 && ang < 0.25) {
      const edge = r > 13.6;
      const t = (r - 9.5) / 5.7;
      im.set(x, y, edge ? ramp(steel, 0.7 + (x + y) % 2 * 0.2) : ramp(gold, 0.4 + t * 0.5));
    }
  }
  // púa trasera (lado izquierdo de la cabeza)
  for (let i = 0; i < 6; i++) { im.set(hx - 4 - i, hy + 3 + Math.floor(i * 0.6), ramp(gold, 0.7 - i * 0.05)); if (i < 4) im.set(hx - 4 - i, hy + 4 + Math.floor(i * 0.6), ramp(gold, 0.45)); }
  // punta superior
  for (let i = 0; i < 5; i++) { im.set(hx + 1 + Math.floor(i * 0.5), hy - 4 - i, ramp(steel, 0.6)); im.set(hx + Math.floor(i * 0.5), hy - 4 - i, ramp(gold, 0.6)); }
  return im;
}

// Textura de estrella/chispa (para partículas aditivas)
export function sparkleTexture(size = 64) {
  const c = makeCanvas(size, size); const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(255,250,220,0.9)'); g.addColorStop(0.4, 'rgba(255,220,140,0.25)'); g.addColorStop(1, 'rgba(255,200,100,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';
  const s = size / 2;
  for (const [w, l] of [[size * 0.035, s], [size * 0.02, s * 0.6]]) {
    ctx.save(); ctx.translate(s, s);
    for (let k = 0; k < 2; k++) {
      ctx.rotate(k === 0 ? 0 : Math.PI / 2);
      const lg = ctx.createLinearGradient(-l, 0, l, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,1)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(0, -w); ctx.lineTo(l, 0); ctx.lineTo(0, w); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function softDotTexture(size = 64, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = makeCanvas(size, size); const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function heartTexture(size = 64) {
  const c = makeCanvas(size, size); const ctx = c.getContext('2d');
  const px = [
    '..XX.XX..', '.XXXXXXX.', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'];
  const cs = size / 10;
  px.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') { ctx.fillStyle = (x + y) % 5 === 0 ? '#ff9ab0' : '#ff3a6a'; ctx.fillRect((x + 0.5) * cs, (y + 1) * cs, cs, cs); } }));
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}
