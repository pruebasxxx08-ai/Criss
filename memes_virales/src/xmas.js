// Utilería navideña y de escuela: skins de NPCs (maestro, compañeros, Santa) con caras animables,
// objetos (pupitres, reloj, timbre, árbol de Navidad, regalos, muñeco de nieve, mochila, gorro, luces)
// y efectos (nieve cayendo, confeti, fuegos artificiales, hojas de papel, anillos de sonido, polvo de nieve).
import * as THREE from 'three';
import { PixelImage, makeCanvas, paintBox, ramp, hex, mix, shade } from './textures.js';
import { Character } from './rig.js';
import { VoxelWorld, extrudeSprite } from './world.js';
import { PointSystem } from './fx.js';
import { softDotTexture, sparkleTexture } from './textures.js';
import { mulberry32, clamp, smoothstep, hash1 } from './util.js';

// ===================================================================== texturas utilitarias
export function pixTexture(w, h, draw) {
  const c = makeCanvas(w, h); const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  t.userData = { canvas: c };
  return t;
}
const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
function noiseFill(ctx, w, h, pal, seed = 1, amt = 0.3) {
  const rng = mulberry32(seed);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { ctx.fillStyle = rgb(ramp(pal, 0.5 + (rng() - 0.5) * amt * 2)); ctx.fillRect(x, y, 1, 1); }
}
export function stdMat(opts) { return new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...opts }); }
export function box(w, h, d, mat, pos = [0, 0, 0], parent = null, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(...pos); m.castShadow = cast; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}

// ===================================================================== SKINS DE NPCs
// Cara estándar (cabeza 8x8, cara frontal en x 8..15, y 8..15 de la skin):
//   ojo izq: blanco (9,12) pupila (10,12) · ojo der: pupila (13,12) blanco (14,12) · boca (11..12, 14)
const FACE = { eyeL: [[9, 12], [10, 12]], eyeR: [[13, 12], [14, 12]], mouth: [[11, 14], [12, 14]] };

function baseHead(im, { skin, hair, hairStyle = 'short', eyeColor = hex('#3a2a1a'), brows = null, rng }) {
  const n = () => (rng() - 0.5) * 0.12;
  paintBox(im, 0, 0, 8, 8, 8, (f, x, y) => {
    if (f === 'top') return hairStyle === 'bald' ? ramp(skin, 0.6 + n()) : ramp(hair, 0.5 + n());
    if (f === 'bottom') return ramp(skin, 0.4);
    if (f === 'front') {
      if (hairStyle !== 'bald') {
        if (y === 0) return ramp(hair, 0.55 + n());
        if (y === 1 && (hairStyle === 'bangs' ? x < 6 : (x === 0 || x === 7 || x === 1))) return ramp(hair, 0.45 + n());
        if (y === 2 && hairStyle === 'bangs' && x < 3) return ramp(hair, 0.4 + n());
      } else if (y === 0 && (x === 0 || x === 7)) return ramp(hair, 0.5);
      if (y === 3 && brows && (x === 1 || x === 2 || x === 5 || x === 6)) return brows;
      if (y === 4) { if (x === 1 || x === 6) return hex('#f4f4f4'); if (x === 2 || x === 5) return eyeColor; }
      if (y === 5 && (x === 3 || x === 4)) return ramp(skin, 0.25);
      if (y === 6 && (x === 3 || x === 4)) return hex('#8a3a34');
      return ramp(skin, 0.55 + n());
    }
    if (f === 'back') return hairStyle === 'bald' ? (y < 5 ? ramp(hair, 0.5 + n()) : ramp(skin, 0.5)) : (y < 7 ? ramp(hair, 0.5 + n()) : ramp(skin, 0.45));
    if (hairStyle === 'bald') return y >= 1 && y <= 4 && (f === 'right' ? x < 4 : x > 3) ? ramp(hair, 0.5 + n()) : ramp(skin, 0.5 + n());
    return y < 3 || (f === 'right' ? x < 2 : x > 5) && y < 6 ? ramp(hair, 0.48 + n()) : ramp(skin, 0.48 + n());
  });
}

export function studentSkin(seed = 1, { hair = '#5a3a22', skinTone = '#e0a884', shirt = '#c0392b', pants = '#2f4a78', shoes = '#f0f0f0', hairStyle = 'short', stripe = null } = {}) {
  const rng = mulberry32(seed);
  const im = new PixelImage(64, 64);
  const sk = [shade(hex(skinTone), 0.78), hex(skinTone), shade(hex(skinTone), 1.08)];
  const hr = [shade(hex(hair), 0.7), hex(hair), shade(hex(hair), 1.25)];
  const sh = [shade(hex(shirt), 0.65), shade(hex(shirt), 0.85), hex(shirt), shade(hex(shirt), 1.12)];
  const pa = [shade(hex(pants), 0.7), hex(pants), shade(hex(pants), 1.15)];
  const n = () => (rng() - 0.5) * 0.12;
  baseHead(im, { skin: sk, hair: hr, hairStyle, brows: shade(hex(hair), 0.8), rng });
  paintBox(im, 16, 16, 8, 12, 4, (f, x, y) => {
    if (f === 'front' && stripe && (y === 5 || y === 6)) return hex(stripe);
    if (f === 'front' && y === 0 && x > 1 && x < 6) return ramp(sh, 0.25);
    if (f === 'front' && (y === 4) && (x === 2 || x === 5)) return ramp(sh, 0.3); // cordones de la sudadera
    if (y >= 10) return ramp(sh, 0.3 + n());
    return ramp(sh, 0.55 + n() + (f === 'back' ? -0.08 : 0));
  });
  const arm = (f, x, y) => (y >= 10 ? (f === 'bottom' ? ramp(sk, 0.5) : ramp(sh, 0.3 + n())) : y === 11 ? ramp(sk, 0.5) : ramp(sh, 0.5 + n()));
  paintBox(im, 40, 16, 4, 12, 4, (f, x, y) => (y >= 11 || f === 'bottom' ? ramp(sk, 0.5 + n()) : arm(f, x, y)));
  paintBox(im, 32, 48, 4, 12, 4, (f, x, y) => (y >= 11 || f === 'bottom' ? ramp(sk, 0.5 + n()) : arm(f, x, y)));
  const leg = (f, x, y) => (y >= 10 ? (y === 10 ? hex('#d8d8d8') : ramp([shade(hex(shoes), 0.75), hex(shoes)], 0.5 + n())) : ramp(pa, 0.5 + n() + (x === 0 ? -0.1 : 0)));
  paintBox(im, 0, 16, 4, 12, 4, leg); paintBox(im, 16, 48, 4, 12, 4, leg);
  return im.toCanvas();
}

export function teacherSkin(seed = 31) {
  const rng = mulberry32(seed);
  const im = new PixelImage(64, 64);
  const sk = [hex('#c58f6c'), hex('#dca582'), hex('#ebbb98')];
  const hr = [hex('#8e9096'), hex('#b4b6bc'), hex('#d6d8dc')];
  const sweater = [hex('#4a2a1c'), hex('#663b26'), hex('#7d4a30'), hex('#8f5838')];
  const khaki = [hex('#7a6a4c'), hex('#94825e'), hex('#a89672')];
  const n = () => (rng() - 0.5) * 0.12;
  baseHead(im, { skin: sk, hair: hr, hairStyle: 'bald', brows: hex('#9a9ca2'), eyeColor: hex('#2a3a5a'), rng });
  // bigote (cara frontal y=6 -> píxel 14) y boca debajo
  for (let x = 1; x <= 6; x++) im.set(8 + x, 14, ramp(hr, 0.45 + (x === 1 || x === 6 ? -0.15 : 0)));
  im.set(11, 15, hex('#7a3530')); im.set(12, 15, hex('#7a3530'));
  // lentes (capa exterior, cara frontal en 40..47, 8..15)
  const frame = hex('#1c1c22'), lens = [210, 230, 255];
  for (const [x0, x1] of [[0, 3], [4, 7]]) {
    for (let x = x0; x <= x1; x++) { im.set(40 + x, 11, frame); im.set(40 + x, 13, frame); }
    im.set(40 + x0, 12, frame); im.set(40 + x1, 12, frame);
  }
  im.set(43, 12, frame); im.set(44, 12, frame);
  im.set(41, 11, [lens[0], lens[1], lens[2]], 255);
  // suéter con cuello de camisa y corbata
  paintBox(im, 16, 16, 8, 12, 4, (f, x, y) => {
    if (f === 'front') {
      if (y === 0 && (x === 2 || x === 5)) return hex('#f2f2ee');
      if (y <= 1 && (x === 3 || x === 4)) return hex('#f2f2ee');
      if ((x === 3 || x === 4) && y >= 2 && y <= 6) return x === 3 ? hex('#b51e2a') : hex('#d42a36');
      if (y === 9) return ramp(sweater, 0.2);
      if (y >= 10) return ramp(khaki, 0.5 + n());
    }
    if (y === 9) return ramp(sweater, 0.2);
    if (y >= 10) return ramp(khaki, 0.5 + n());
    return ramp(sweater, 0.55 + n() + ((x + y) % 2 ? 0.05 : -0.05));
  });
  const arm = (f, x, y) => (y >= 11 || f === 'bottom' ? ramp(sk, 0.5 + n()) : y === 10 ? hex('#f2f2ee') : ramp(sweater, 0.55 + n()));
  paintBox(im, 40, 16, 4, 12, 4, arm); paintBox(im, 32, 48, 4, 12, 4, arm);
  const leg = (f, x, y) => (y >= 10 ? ramp([hex('#2a1a10'), hex('#3c2618')], 0.5 + n()) : ramp(khaki, 0.5 + n()));
  paintBox(im, 0, 16, 4, 12, 4, leg); paintBox(im, 16, 48, 4, 12, 4, leg);
  return im.toCanvas();
}

export function santaSkin(seed = 41) {
  const rng = mulberry32(seed);
  const im = new PixelImage(64, 64);
  const sk = [hex('#d88f78'), hex('#efab92'), hex('#fbc2aa')];
  const white = [hex('#cfd3d8'), hex('#e9ecef'), hex('#ffffff')];
  const red = [hex('#6e0c12'), hex('#9a121c'), hex('#c01c28'), hex('#d8303a')];
  const n = () => (rng() - 0.5) * 0.12;
  paintBox(im, 0, 0, 8, 8, 8, (f, x, y) => {
    if (f === 'top') return ramp(red, 0.5 + n());
    if (f === 'front') {
      if (y <= 1) return ramp(white, 0.6 + n());
      if (y === 2) return ramp(sk, 0.55 + n());
      if (y === 3 && (x === 1 || x === 2 || x === 5 || x === 6)) return ramp(white, 0.75);
      if (y === 4) { if (x === 1 || x === 6) return hex('#f4f4f4'); if (x === 2 || x === 5) return hex('#2a2440'); }
      if (y === 5 && (x === 0 || x === 7)) return ramp(white, 0.5 + n());
      if (y === 5 && (x === 1 || x === 6)) return hex('#e8707a');
      if (y === 5 && (x === 3 || x === 4)) return hex('#e08a80');
      if (y >= 6) return (y === 6 && (x === 3 || x === 4)) ? hex('#7a2e30') : ramp(white, 0.6 + n() - (y - 6) * 0.08);
      if (y === 5) return ramp(white, 0.55 + n());
      return ramp(sk, 0.55 + n());
    }
    if (f === 'back') return y <= 1 ? ramp(white, 0.6 + n()) : ramp(white, 0.5 + n());
    if (f === 'bottom') return ramp(white, 0.5);
    if (y <= 1) return ramp(white, 0.6 + n());
    return (f === 'right' ? x < 4 : x > 3) || y > 4 ? ramp(white, 0.55 + n()) : ramp(sk, 0.5 + n());
  });
  paintBox(im, 16, 16, 8, 12, 4, (f, x, y) => {
    if (y === 7 || y === 8) return (f === 'front' && (x === 3 || x === 4)) ? hex('#f0c040') : hex('#1a1414');
    if (f === 'front' && (x === 3 || x === 4)) return ramp(white, 0.6 + n());
    if (f === 'front' && y <= 3 && x > 1 && x < 6) return ramp(white, 0.55 + n()); // barba sobre el pecho
    if (y >= 11) return ramp(white, 0.55 + n());
    return ramp(red, 0.55 + n());
  });
  const arm = (f, x, y) => (y >= 11 || f === 'bottom' ? hex('#1e1a1a') : y >= 9 ? ramp(white, 0.6 + n()) : ramp(red, 0.55 + n()));
  paintBox(im, 40, 16, 4, 12, 4, arm); paintBox(im, 32, 48, 4, 12, 4, arm);
  const leg = (f, x, y) => (y >= 7 ? (y === 7 ? ramp(white, 0.6) : ramp([hex('#141010'), hex('#2a2222')], 0.5 + n())) : ramp(red, 0.5 + n()));
  paintBox(im, 0, 16, 4, 12, 4, leg); paintBox(im, 16, 48, 4, 12, 4, leg);
  return im.toCanvas();
}

// Cara animable para NPCs (mismo esquema de píxeles: ojos y boca de baseHead)
export class NPCFace {
  constructor(char, { skin = [220, 168, 132], mouthY = 14 } = {}) {
    this.char = char; this.skin = skin; this.mouthY = mouthY;
    this.ctx = char.skinCanvas.getContext('2d', { willReadFrequently: true });
    this.orig = this.ctx.getImageData(0, 0, 64, 64);
    this.img = this.ctx.getImageData(0, 0, 64, 64);
    this.key = '';
  }
  px(x, y, c) { const i = (y * 64 + x) * 4; const d = this.img.data; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
  get(x, y) { const i = (y * 64 + x) * 4; const d = this.orig.data; return [d[i], d[i + 1], d[i + 2]]; }
  set({ eyes = 'open', mouth = 'closed', look = 0 } = {}) {
    const key = eyes + '|' + mouth + '|' + look;
    if (key === this.key) return;
    this.key = key;
    this.img.data.set(this.orig.data);
    const skin = this.skin, white = [244, 244, 244], pupil = this.get(10, 12), dark = [40, 30, 30];
    const L = [[9, 12], [10, 12]], R = [[13, 12], [14, 12]];
    if (look !== 0) { // mirar a un lado (-1 izq, 1 der)
      const pl = look < 0 ? 9 : 10, pr = look < 0 ? 13 : 14;
      for (const [x, y] of [...L, ...R]) this.px(x, y, white);
      this.px(pl, 12, pupil); this.px(pr, 12, pupil);
    }
    if (eyes === 'closed' || eyes === 'blink') { for (const [x, y] of [...L, ...R]) this.px(x, y, shade(skin, 0.72)); }
    else if (eyes === 'happy') { for (const [x, y] of [...L, ...R]) this.px(x, y, dark); this.px(8, 13, [236, 120, 120]); this.px(15, 13, [236, 120, 120]); }
    else if (eyes === 'wide') { this.px(9, 11, white); this.px(10, 11, white); this.px(13, 11, white); this.px(14, 11, white); }
    else if (eyes === 'bored') { this.px(9, 11, shade(skin, 0.7)); this.px(10, 11, shade(skin, 0.7)); this.px(13, 11, shade(skin, 0.7)); this.px(14, 11, shade(skin, 0.7)); this.px(9, 12, shade(skin, 0.75)); this.px(14, 12, shade(skin, 0.75)); }
    const mouthY = this.mouthY; // (el maestro tiene bigote: su boca va una fila más abajo)
    if (mouth === 'open') { this.px(11, mouthY, [60, 12, 16]); this.px(12, mouthY, [60, 12, 16]); this.px(10, mouthY, shade(skin, 0.6)); this.px(13, mouthY, shade(skin, 0.6)); if (mouthY < 15) { this.px(11, 15, [90, 20, 26]); this.px(12, 15, [90, 20, 26]); } }
    else if (mouth === 'smile') { this.px(10, mouthY - 1, shade(skin, 0.55)); this.px(13, mouthY - 1, shade(skin, 0.55)); this.px(11, mouthY, shade(skin, 0.5)); this.px(12, mouthY, shade(skin, 0.5)); }
    else if (mouth === 'grin') { this.px(10, mouthY, [240, 240, 236]); this.px(11, mouthY, [240, 240, 236]); this.px(12, mouthY, [240, 240, 236]); this.px(13, mouthY, [240, 240, 236]); }
    else if (mouth === 'o') { this.px(11, mouthY, [50, 10, 14]); this.px(12, mouthY, [50, 10, 14]); this.px(11, mouthY + (mouthY < 15 ? 1 : -1), [70, 14, 20]); this.px(12, mouthY + (mouthY < 15 ? 1 : -1), [70, 14, 20]); }
    this.ctx.putImageData(this.img, 0, 0);
    this.char.updateTexture();
  }
}

export const KID_LOOKS = [
  { hair: '#3a2416', skinTone: '#c68a64', shirt: '#2e6fd1', pants: '#283c5e', shoes: '#f2f2f2', hairStyle: 'short' },
  { hair: '#d8b060', skinTone: '#f0c4a4', shirt: '#2f9e55', pants: '#3a3a44', shoes: '#c03030', hairStyle: 'bangs', stripe: '#f2f2f2' },
  { hair: '#1e1a18', skinTone: '#8d5a3c', shirt: '#e0b12e', pants: '#2f4a78', shoes: '#202020', hairStyle: 'short' },
  { hair: '#b5542a', skinTone: '#f2c8aa', shirt: '#7b4bc2', pants: '#283c5e', shoes: '#f2f2f2', hairStyle: 'bangs' },
  { hair: '#5a3a22', skinTone: '#dca07a', shirt: '#d8383a', pants: '#40404a', shoes: '#f2f2f2', hairStyle: 'short', stripe: '#ffffff' },
  { hair: '#2a1a12', skinTone: '#b87a56', shirt: '#18a0a8', pants: '#2c3446', shoes: '#e8c020', hairStyle: 'bangs' },
  { hair: '#e0c080', skinTone: '#f6d0b4', shirt: '#f08a24', pants: '#3a3a44', shoes: '#2a2a2a', hairStyle: 'short' },
  { hair: '#3a2416', skinTone: '#a86a48', shirt: '#c81e2a', pants: '#2a3a60', shoes: '#f2f2f2', hairStyle: 'bangs', stripe: '#ffffff' },
];

let _npcCount = 0;
export function makeNPC(kind, i = 0) {
  let canvas, name;
  if (kind === 'teacher') { canvas = teacherSkin(); name = 'teacher'; }
  else if (kind === 'santa') { canvas = santaSkin(); name = 'santa'; }
  else { const L = KID_LOOKS[i % KID_LOOKS.length]; canvas = studentSkin(101 + i * 13, L); name = 'kid' + i; }
  const ch = new Character({ skinCanvas: canvas, slim: false, name: name + '_' + (++_npcCount), overlay: true, roughness: 0.85 });
  const skinTone = kind === 'teacher' ? hex('#dca582') : kind === 'santa' ? hex('#efab92') : hex(KID_LOOKS[i % KID_LOOKS.length].skinTone);
  ch.face = new NPCFace(ch, { skin: skinTone, mouthY: kind === 'teacher' ? 15 : 14 });
  ch.kind = kind;
  if (kind === 'santa') addSantaHat(ch, { santa: true });
  return ch;
}

// ===================================================================== ACCESORIOS
const _mats = {};
function cmat(key, opts) { return (_mats[key] ||= stdMat(opts)); }

// Gorro de Santa (sobre headTop). Para el héroe aparece con escala animable (g.scale).
export function addSantaHat(ch, { santa = false } = {}) {
  const red = cmat('hatRed', { color: 0xc81e2a, roughness: 0.9 });
  const fur = cmat('hatFur', { color: 0xf4f4f2, roughness: 1 });
  const g = new THREE.Group();
  box(9.6, 2.2, 9.6, fur, [0, 0.6, 0], g);
  const layers = [[8.4, 2.4, 0, 2.6, 0], [6.8, 2.4, 0.3, 4.8, -0.4], [5.0, 2.2, 0.8, 6.8, -1.0], [3.4, 2.0, 1.6, 8.4, -1.8], [2.2, 1.8, 2.7, 9.4, -2.6]];
  for (const [s, h, x, y, z] of layers) box(s, h, s, red, [x, y, z], g);
  box(2.4, 2.4, 2.4, fur, [3.8, 9.4, -3.4], g);
  g.position.set(0, -0.6, 0);
  ch.sockets.headTop.add(g);
  ch.hat = g;
  return g;
}

export function addBackpack(ch, color = 0xd0302c) {
  const main = cmat('bp' + color, { color, roughness: 0.8 });
  const dark = cmat('bpd' + color, { color: new THREE.Color(color).multiplyScalar(0.6), roughness: 0.85 });
  const g = new THREE.Group();
  box(8.6, 10.5, 4.2, main, [0, -1.2, -4.3], g);
  box(6.4, 4.6, 1.6, dark, [0, -3.6, -7.0], g);
  box(8.8, 1.0, 4.4, dark, [0, 4.0, -4.3], g);
  box(1.4, 1.4, 1.4, cmat('zip', { color: 0xd8c040, metalness: 0.6, roughness: 0.4 }), [2.6, -2.0, -7.9], g);
  for (const x of [-2.6, 2.6]) { box(1.2, 9.6, 0.6, dark, [x, -0.5, 2.4], g); box(1.2, 0.6, 5.0, dark, [x, 4.3, 0.1], g); }
  ch.bones.spine.add(g);
  g.position.set(0, 2, 0);
  ch.backpack = g;
  return g;
}

export function addScarf(ch, color = 0xd92a33) {
  const m = cmat('scarf' + color, { color, roughness: 0.95 });
  const g = new THREE.Group();
  box(9.2, 1.8, 5.4, m, [0, 0, 0], g);
  box(2.2, 5, 0.8, m, [2.2, -3, 2.8], g);
  ch.bones.spine.add(g);
  g.position.set(0, 5.6, 0);
  return g;
}

// ===================================================================== MOBILIARIO DE ESCUELA
function woodTex(seed, pal) {
  return pixTexture(16, 16, (ctx) => {
    const rng = mulberry32(seed);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      let t = 0.55 + (rng() - 0.5) * 0.18 + Math.sin(y * 0.9 + x * 0.15) * 0.12;
      if (y % 5 === 0) t -= 0.25;
      ctx.fillStyle = rgb(ramp(pal, t)); ctx.fillRect(x, y, 1, 1);
    }
  });
}
let _desk = null;
function deskMats() {
  if (_desk) return _desk;
  _desk = {
    top: stdMat({ map: woodTex(3, [hex('#8a6038'), hex('#a8784a'), hex('#c4935e')]), roughness: 0.7 }),
    metal: stdMat({ color: 0x4a5058, metalness: 0.6, roughness: 0.45 }),
    seat: stdMat({ map: woodTex(5, [hex('#7a5232'), hex('#96683e'), hex('#b07c4c')]), roughness: 0.75 }),
  };
  return _desk;
}
// Pupitre + silla. Origen en el piso, el alumno se sienta mirando a +Z (silla detrás del pupitre).
export function makeDesk({ chair = true, books = true, seed = 1 } = {}) {
  const M = deskMats();
  const g = new THREE.Group();
  const top = box(17, 1.2, 11, M.top, [0, 18.4, 9], g);
  for (const [x, z] of [[-7.6, 4.4], [7.6, 4.4], [-7.6, 13.6], [7.6, 13.6]]) box(0.9, 17.8, 0.9, M.metal, [x, 8.9, z], g);
  box(15.8, 3.2, 0.6, M.metal, [0, 15.6, 13.9], g); // faldón
  if (chair) {
    // la silla es un subgrupo con pivote en la pata trasera (para poder volcarla)
    const c = new THREE.Group(); c.position.set(0, 0, -5); g.add(c); g.userData.chair = c;
    box(10.5, 1.0, 9, M.seat, [0, 9.8, 4], c);
    box(10.5, 8.5, 1.0, M.seat, [0, 17.6, -1.0], c);
    for (const [x, z] of [[-4.6, 0], [4.6, 0], [-4.6, 8], [4.6, 8]]) box(0.8, 9.6, 0.8, M.metal, [x, 4.8, z], c);
    box(0.8, 8, 0.8, M.metal, [-4.6, 13.5, -1.0], c); box(0.8, 8, 0.8, M.metal, [4.6, 13.5, -1.0], c);
  }
  if (books) {
    const rng = mulberry32(seed * 7);
    const cols = [0x2a5caa, 0xb83a2e, 0x2f8a4a, 0xd0a030, 0x7a4aa0];
    const bk = stdMat({ color: cols[Math.floor(rng() * cols.length)], roughness: 0.8 });
    const b = box(6, 0.9, 8, bk, [-3 + rng() * 2, 19.45, 9 + rng()], g); b.rotation.y = (rng() - 0.5) * 0.5;
    const paper = stdMat({ color: 0xf4f2ea, roughness: 0.9 });
    const p = box(5.2, 0.15, 7, paper, [3.5, 19.1, 8.5], g); p.rotation.y = (rng() - 0.5) * 0.4; g.userData.paper = p;
    const pen = stdMat({ color: 0xe8c020, roughness: 0.6 });
    const pp = box(0.4, 0.4, 5, pen, [5.5, 19.3, 9.5], g); pp.rotation.y = 0.8;
  }
  g.userData.top = top;
  return g;
}

// Reloj de pared (cara mirando a +Z). setClock(c, h, m, s)
export function makeClock(radius = 7) {
  const g = new THREE.Group();
  const faceTex = pixTexture(128, 128, (ctx, w) => {
    ctx.fillStyle = '#f6f3ea'; ctx.beginPath(); ctx.arc(64, 64, 64, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e6e0d0'; ctx.beginPath(); ctx.arc(64, 64, 64, 0, Math.PI * 2); ctx.arc(64, 64, 58, 0, Math.PI * 2, true); ctx.fill();
    ctx.fillStyle = '#1a1a1e';
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * Math.PI * 2, big = i % 5 === 0;
      const r0 = big ? 46 : 52, r1 = 57;
      ctx.save(); ctx.translate(64, 64); ctx.rotate(a);
      ctx.fillRect(big ? -2 : -0.8, -r1, big ? 4 : 1.6, r1 - r0); ctx.restore();
    }
    ctx.font = 'bold 15px "Liberation Sans", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let k = 1; k <= 12; k++) { const a = k / 12 * Math.PI * 2; ctx.fillText(String(k), 64 + Math.sin(a) * 36, 64 - Math.cos(a) * 36); }
  });
  faceTex.magFilter = THREE.LinearFilter; faceTex.minFilter = THREE.LinearFilter;
  const rim = stdMat({ color: 0x24262c, metalness: 0.5, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.9, radius + 0.9, 2.2, 40), rim);
  body.rotation.x = Math.PI / 2; body.castShadow = true; g.add(body);
  const face = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), stdMat({ map: faceTex, roughness: 0.5 }));
  face.position.z = 1.15; g.add(face);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(radius + 0.2, 48), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0.1 }));
  glass.position.z = 1.9; g.add(glass);
  const handMat = stdMat({ color: 0x141418, roughness: 0.5 });
  const mkHand = (len, wd, mat, z) => {
    const p = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(wd, len, 0.3), mat);
    m.position.y = len / 2 - len * 0.15; p.add(m); p.position.z = z; g.add(p); return p;
  };
  g.userData.hour = mkHand(radius * 0.52, 0.75, handMat, 1.35);
  g.userData.minute = mkHand(radius * 0.8, 0.5, handMat, 1.5);
  g.userData.second = mkHand(radius * 0.9, 0.22, stdMat({ color: 0xd01a1a, roughness: 0.5, emissive: 0x200000 }), 1.65);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.5, 16), stdMat({ color: 0xd01a1a })); cap.rotation.x = Math.PI / 2; cap.position.z = 1.85; g.add(cap);
  return g;
}
export function setClock(c, h, m, s) {
  const u = c.userData;
  u.second.rotation.z = -s / 60 * Math.PI * 2;
  u.minute.rotation.z = -(m + s / 60) / 60 * Math.PI * 2;
  u.hour.rotation.z = -((h % 12) + (m + s / 60) / 60) / 12 * Math.PI * 2;
}

// Timbre escolar clásico (domo rojo con martillo). Mira a +Z. ring(t, k) lo hace vibrar.
export function makeBell(radius = 5) {
  const g = new THREE.Group();
  const plate = stdMat({ color: 0x2a2c32, metalness: 0.6, roughness: 0.4 });
  box(4, 4, 1.4, plate, [0, 0, 0.7], g);
  const pts = [];
  for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * radius + 0.01, Math.cos(a) * radius * 0.55)); }
  pts.push(new THREE.Vector2(radius * 1.04, -0.2));
  const red = new THREE.MeshStandardMaterial({ color: 0xd2141c, metalness: 0.35, roughness: 0.3, side: THREE.DoubleSide });
  const dome = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), red);
  dome.rotation.x = Math.PI / 2; dome.castShadow = true;
  const domeP = new THREE.Group(); domeP.add(dome); domeP.position.z = 1.6; g.add(domeP);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.02, 0.35, 8, 40), red); lip.position.z = 1.4; domeP.add(lip);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), plate); knob.position.z = radius * 0.55 + 1.6; g.add(knob);
  const hammer = new THREE.Group();
  const arm = box(0.5, 3.4, 0.5, plate, [0, 1.7, 0], hammer); arm.castShadow = false;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), plate); head.position.y = 3.4; hammer.add(head);
  hammer.position.set(0, -radius * 1.05 - 1.2, 2.2); hammer.rotation.z = 0;
  g.add(hammer);
  g.userData = { domeP, hammer, red };
  g.userData.ring = (t, k) => {
    const v = Math.sin(t * 2 * Math.PI * 22) * k;
    domeP.rotation.z = v * 0.06; domeP.rotation.x = Math.cos(t * 2 * Math.PI * 17) * k * 0.035;
    domeP.position.x = Math.sin(t * 2 * Math.PI * 31) * k * 0.25;
    hammer.rotation.z = Math.sin(t * 2 * Math.PI * 11) * k * 0.45;
    red.emissive = red.emissive || new THREE.Color(); red.emissive.setRGB(0.25 * k, 0.02 * k, 0.02 * k);
  };
  return g;
}

// Puerta de madera con ventanita (pivote en el borde izquierdo, cara hacia +Z)
export function makeDoor(w = 14, h = 30) {
  const g = new THREE.Group();
  const wood = stdMat({ map: woodTex(9, [hex('#6a4426'), hex('#845632'), hex('#9c6a40')]), roughness: 0.75 });
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.4), wood); pane.position.set(w / 2, h / 2, 0); pane.castShadow = true; pane.receiveShadow = true; g.add(pane);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, h * 0.3, 1.5), new THREE.MeshStandardMaterial({ color: 0xbcd8f0, roughness: 0.1, metalness: 0.2, emissive: 0x304050 }));
  glass.position.set(w / 2, h * 0.7, 0); g.add(glass);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), stdMat({ color: 0xd4b040, metalness: 0.8, roughness: 0.3 })); knob.position.set(w - 2, h * 0.45, 1.2); g.add(knob);
  return g;
}

// Texto de gis en el pizarrón (plano con textura de canvas)
export function makeChalkText(w, h, lines, { px = 4 } = {}) {
  const tex = pixTexture(Math.round(w * px), Math.round(h * px), (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const rng = mulberry32(5);
    for (const L of lines) {
      ctx.save();
      ctx.translate(L.x * W, L.y * H); ctx.rotate((L.rot || 0) * Math.PI / 180);
      ctx.font = `${L.bold ? 'bold ' : ''}${Math.round(L.size * px)}px "Liberation Sans", Arial, sans-serif`;
      ctx.fillStyle = L.color || 'rgba(240,240,232,0.92)';
      ctx.textAlign = L.align || 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(L.text, 0, 0);
      ctx.restore();
    }
    // textura de gis: borrar píxeles al azar
    const id = ctx.getImageData(0, 0, W, H);
    for (let i = 0; i < id.data.length; i += 4) if (id.data[i + 3] > 0 && rng() < 0.22) id.data[i + 3] *= 0.35;
    ctx.putImageData(id, 0, 0);
  });
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, depthWrite: false }));
  return m;
}

// ===================================================================== NAVIDAD
// Árbol de Navidad de vóxeles finos. height en unidades (1 bloque = 16). Devuelve grupo con update(t, lightsOn 0..1)
export function makeXmasTree(A, { height = 120, seed = 3, snow = true, star = true, lights = 140, ornaments = 60 } = {}) {
  const g = new THREE.Group();
  const vs = 4; // tamaño de vóxel
  const w = new VoxelWorld(A.atlas);
  const H = Math.round(height / vs);
  const rng = mulberry32(seed);
  const trunkH = Math.round(H * 0.1);
  w.fill(-1, 0, -1, 0, trunkH, 0, 'log');
  const surf = [];
  for (let y = trunkH; y < H; y++) {
    const u = (y - trunkH) / (H - trunkH);
    const tier = ((y - trunkH) % Math.max(4, Math.round(H / 7))) / Math.max(4, Math.round(H / 7));
    const r = (1 - u) * H * 0.34 * (0.78 + 0.32 * (1 - tier)) + 0.6;
    const R = Math.ceil(r);
    for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
      const d = Math.hypot(x + 0.5, z + 0.5);
      if (d <= r) {
        const top = d > r - 1.6 && rng() < 0.55;
        w.set(x, y, z, snow && top && rng() < 0.5 ? 'pineSnow' : 'pine');
        if (d > r - 1.2) surf.push([x, y, z, d]);
      }
    }
  }
  const mesh = w.build({ scale: vs, roughness: 0.95 });
  mesh.position.set(-vs * 0, 0, 0);
  g.add(mesh);
  // adornos: esferitas de colores
  const ornCols = [[0.85, 0.08, 0.1], [0.95, 0.75, 0.15], [0.1, 0.35, 0.85], [0.75, 0.75, 0.8], [0.6, 0.1, 0.6]];
  const ornMat = new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.25, envMapIntensity: 1.2 });
  const orn = new THREE.InstancedMesh(new THREE.SphereGeometry(1.6, 10, 8), ornMat, ornaments);
  const m4 = new THREE.Matrix4();
  const pick = () => surf[Math.floor(rng() * surf.length)];
  for (let i = 0; i < ornaments; i++) {
    const [x, y, z, d] = pick(); const a = Math.atan2(z + 0.5, x + 0.5);
    const rr = (d + 0.4) * vs;
    m4.makeTranslation(Math.cos(a) * rr, (y + 0.3) * vs, Math.sin(a) * rr);
    orn.setMatrixAt(i, m4); orn.setColorAt(i, new THREE.Color(...ornCols[i % ornCols.length]));
  }
  orn.castShadow = true; g.add(orn);
  // luces (emisivas, titilan)
  const lc = [[1, 0.25, 0.2], [0.25, 1, 0.35], [1, 0.8, 0.25], [0.3, 0.55, 1], [1, 0.95, 0.85]];
  const lightMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const li = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), lightMat, lights);
  const lp = [];
  for (let i = 0; i < lights; i++) {
    // espiral para que se vea como una tira de luces
    const u = i / lights; const y = trunkH * vs + u * (H - trunkH - 2) * vs;
    const r = (1 - (y / vs - trunkH) / (H - trunkH)) * H * 0.34 * vs * 0.98 + 2;
    const a = u * Math.PI * 2 * 7 + rng() * 0.3;
    m4.makeTranslation(Math.cos(a) * r, y, Math.sin(a) * r);
    li.setMatrixAt(i, m4);
    lp.push({ c: lc[i % lc.length], ph: rng() * 6.28, sp: 1.5 + rng() * 2.5, y: y / height });
  }
  g.add(li);
  let starM = null;
  if (star) {
    const sp = starSprite();
    starM = extrudeSprite(sp, { voxel: 0.9, depth: 1.6, emissiveFn: () => [255, 200, 60] });
    starM.material.emissiveIntensity = 2.2;
    starM.position.set(0, H * vs + 4, 0);
    g.add(starM);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(64), color: new THREE.Color(3, 2.4, 1.2), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    glow.scale.set(30, 30, 1); glow.position.copy(starM.position); g.add(glow); g.userData.starGlow = glow;
  }
  const col = new THREE.Color();
  g.userData.update = (t, on = 1, wave = null) => {
    for (let i = 0; i < lp.length; i++) {
      const q = lp[i];
      let k = on;
      if (wave != null) k = smoothstep(q.y - 0.05, q.y + 0.05, wave);
      const tw = 0.65 + 0.35 * Math.sin(t * q.sp + q.ph);
      const I = k * tw * 3.2;
      col.setRGB(q.c[0] * I + 0.02, q.c[1] * I + 0.02, q.c[2] * I + 0.02);
      li.setColorAt(i, col);
    }
    li.instanceColor.needsUpdate = true;
    if (starM) { const s = wave != null ? smoothstep(0.92, 1.0, wave) : on; starM.material.emissiveIntensity = 0.2 + 2.6 * s; starM.rotation.y = Math.sin(t * 0.8) * 0.3; if (g.userData.starGlow) g.userData.starGlow.material.opacity = s; }
  };
  g.userData.update(0, 1);
  return g;
}
function starSprite() {
  const S = 15; const im = new PixelImage(S, S);
  const c = 7;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - c, dy = y - c;
    const a = Math.atan2(dy, dx), r = Math.hypot(dx, dy);
    const k = Math.cos(5 * (a + Math.PI / 2)) * 0.5 + 0.5;
    const R = 3 + 4.2 * Math.pow(k, 2.2);
    if (r <= R) im.set(x, y, r < 2.5 ? hex('#fff4b0') : mix(hex('#ffd23a'), hex('#e09a10'), r / 8));
  }
  return im;
}

// Regalo con listón y moño
const GIFT_COLS = [[0xc81e2a, 0xf2c030], [0x1f7a3a, 0xd8222c], [0x2a5cc8, 0xe8e8f0], [0x7a3ab0, 0xf2c030], [0xf0f0f0, 0xd01e28], [0xe8b020, 0xc81e2a]];
export function makeGift(size = [8, 7, 8], i = 0) {
  const [base, rib] = GIFT_COLS[i % GIFT_COLS.length];
  const tex = pixTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#' + new THREE.Color(base).getHexString(); ctx.fillRect(0, 0, 16, 16);
    const rng = mulberry32(i + 3);
    for (let k = 0; k < 20; k++) { ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(Math.floor(rng() * 16), Math.floor(rng() * 16), 1, 1); }
    ctx.fillStyle = '#' + new THREE.Color(rib).getHexString(); ctx.fillRect(7, 0, 2, 16);
  });
  const g = new THREE.Group();
  const mat = stdMat({ map: tex, roughness: 0.6 });
  const b = box(size[0], size[1], size[2], mat, [0, size[1] / 2, 0], g);
  const rm = stdMat({ color: rib, roughness: 0.45, metalness: 0.2 });
  box(size[0] + 0.2, size[1] + 0.2, 1.6, rm, [0, size[1] / 2, 0], g);
  box(1.6, size[1] + 0.2, size[2] + 0.2, rm, [0, size[1] / 2, 0], g);
  const bow = new THREE.Group(); bow.position.y = size[1] + 0.6; g.add(bow);
  const l1 = box(3, 1.6, 1.2, rm, [-1.4, 0.4, 0], bow); l1.rotation.z = 0.5;
  const l2 = box(3, 1.6, 1.2, rm, [1.4, 0.4, 0], bow); l2.rotation.z = -0.5;
  box(1.2, 1.2, 1.4, rm, [0, 0.2, 0], bow);
  return g;
}

export function makeSnowman(scale = 1) {
  const g = new THREE.Group();
  const snowT = pixTexture(16, 16, (ctx) => noiseFill(ctx, 16, 16, [hex('#cfdbe8'), hex('#e6eef6'), hex('#ffffff')], 9, 0.25));
  const sm = stdMat({ map: snowT, roughness: 1 });
  box(16, 14, 16, sm, [0, 7, 0], g); box(12, 11, 12, sm, [0, 19.5, 0], g); box(10, 9, 10, sm, [0, 29.5, 0], g);
  const coal = stdMat({ color: 0x1a1a1a, roughness: 0.9 });
  for (const x of [-2.2, 2.2]) box(1.6, 1.6, 0.6, coal, [x, 31, 5.1], g);
  for (const y of [16, 19.5, 23]) box(1.4, 1.4, 0.6, coal, [0, y, 6.1], g);
  box(1.6, 1.6, 5, stdMat({ color: 0xff7a18, roughness: 0.6 }), [0, 29.6, 7.4], g);
  const scarf = stdMat({ color: 0xd42a33 }); box(12.6, 2.2, 12.6, scarf, [0, 25, 0], g); box(2.6, 7, 1.2, scarf, [3.5, 21.5, 6.6], g);
  const hat = stdMat({ color: 0x1c1c22, roughness: 0.5 }); box(12, 1.2, 12, hat, [0, 34.6, 0], g); box(8, 7, 8, hat, [0, 38.6, 0], g); box(8.2, 1.4, 8.2, stdMat({ color: 0xc81e2a }), [0, 35.8, 0], g);
  const stick = stdMat({ color: 0x5a3a1e });
  const a1 = box(10, 1, 1, stick, [-10, 21, 0], g); a1.rotation.z = 0.5; const a2 = box(10, 1, 1, stick, [10, 21, 0], g); a2.rotation.z = -0.5;
  g.scale.setScalar(scale);
  return g;
}

// Tira de luces navideñas colgando entre puntos (catenaria). Devuelve grupo con update(t, on)
export function makeStringLights(points, { per = 12, sag = 8, size = 1.3, seed = 1, colors = null } = {}) {
  const cols = colors || [[1, 0.2, 0.15], [0.2, 1, 0.3], [1, 0.75, 0.2], [0.25, 0.5, 1], [1, 0.9, 0.8]];
  const pos = [];
  for (let s = 0; s < points.length - 1; s++) {
    const a = points[s], b = points[s + 1];
    for (let i = 0; i < per; i++) {
      const u = (i + 0.5) / per;
      pos.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]);
    }
  }
  const mat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(size, size * 1.3, size), mat, pos.length);
  const m4 = new THREE.Matrix4();
  pos.forEach((p, i) => { m4.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(i, m4); });
  const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pos.map(p => new THREE.Vector3(p[0], p[1] + size * 0.7, p[2]))), new THREE.LineBasicMaterial({ color: 0x1a2a1a }));
  const g = new THREE.Group(); g.add(im); g.add(wire);
  const rng = mulberry32(seed); const ph = pos.map(() => rng() * 6.28);
  const col = new THREE.Color();
  g.userData.update = (t, on = 1) => {
    pos.forEach((p, i) => {
      const c = cols[i % cols.length]; const k = on * (0.7 + 0.3 * Math.sin(t * 2.2 + ph[i])) * 3.0;
      col.setRGB(c[0] * k + 0.03, c[1] * k + 0.03, c[2] * k + 0.03); im.setColorAt(i, col);
    });
    im.instanceColor.needsUpdate = true;
  };
  g.userData.update(0, 1);
  g.userData.count = pos.length;
  return g;
}

export function makeLampPost(height = 44) {
  const g = new THREE.Group();
  const metal = stdMat({ color: 0x1c2a24, metalness: 0.6, roughness: 0.45 });
  box(2, height, 2, metal, [0, height / 2, 0], g);
  box(4, 2, 4, metal, [0, 1, 0], g);
  box(5.6, 1, 5.6, metal, [0, height + 0.5, 0], g);
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.8, 1.0), toneMapped: false });
  box(4, 5, 4, glow, [0, height + 3.5, 0], g, false);
  box(5.2, 1, 5.2, metal, [0, height + 6.5, 0], g);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(3.2, 1.0, 6, 14), stdMat({ color: 0x1f5a2c, roughness: 0.9 }));
  wreath.position.set(0, height * 0.72, 1.6); g.add(wreath);
  box(1.6, 1.6, 0.8, stdMat({ color: 0xc81e2a }), [0, height * 0.72 - 3, 2.4], g);
  const pl = new THREE.PointLight(0xffc070, 2200, 90, 1.6); pl.position.set(0, height + 3.5, 0); g.add(pl);
  g.userData.light = pl;
  return g;
}

// ===================================================================== EFECTOS
let _dot = null; const dot = () => (_dot ||= softDotTexture(64));
let _spk = null; const spk = () => (_spk ||= sparkleTexture(128));

// Nieve cayendo (determinista). box = [[x0,y0,z0],[x1,y1,z1]]
export class Snowfall {
  constructor({ n = 600, seed = 5, box = [[-120, 0, -120], [120, 140, 60]], size = [0.8, 2.2], speed = [10, 22], wind = [4, 0, 1], color = [1, 1, 1], intensity = 0.9, additive = false } = {}) {
    this.sys = new PointSystem(n, { texture: dot(), scale: 300, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.sys.mat.uniforms.uNear.value.set(10, 30); // copos pegados a la cámara: se desvanecen (no manchas gigantes)
    if (!additive) { this.sys.mat.premultipliedAlpha = true; this.sys.mat.blending = THREE.CustomBlending; this.sys.mat.blendSrc = THREE.OneFactor; this.sys.mat.blendDst = THREE.OneMinusSrcAlphaFactor; }
    this.obj = this.sys.points; this.box = box; this.wind = wind; this.color = color; this.intensity = intensity;
    const rng = mulberry32(seed);
    this.p = [];
    for (let i = 0; i < n; i++) this.p.push({ x: rng(), y: rng(), z: rng(), v: speed[0] + rng() * (speed[1] - speed[0]), s: size[0] + rng() * (size[1] - size[0]), ph: rng() * 6.28, f: 0.6 + rng() * 1.2 });
  }
  update(t, amount = 1, timeScale = 1) {
    const [[x0, y0, z0], [x1, y1, z1]] = this.box; const H = y1 - y0, Wd = x1 - x0, D = z1 - z0;
    const s = this.sys; const tt = t * timeScale;
    this.p.forEach((q, i) => {
      const y = y0 + (((q.y * H - tt * q.v) % H) + H) % H;
      const x = x0 + (((q.x * Wd + tt * this.wind[0] + Math.sin(tt * q.f + q.ph) * 3) % Wd) + Wd) % Wd;
      const z = z0 + (((q.z * D + tt * this.wind[2] + Math.cos(tt * q.f * 0.8 + q.ph) * 2) % D) + D) % D;
      s.pos[i * 3] = x; s.pos[i * 3 + 1] = y; s.pos[i * 3 + 2] = z;
      s.size[i] = q.s; s.alpha[i] = amount * smoothstep(0, 6, y - y0) * smoothstep(0, 10, y1 - y);
      s.col[i * 3] = this.color[0] * this.intensity; s.col[i * 3 + 1] = this.color[1] * this.intensity; s.col[i * 3 + 2] = this.color[2] * this.intensity;
      s.rot[i] = 0;
    });
    s.commit();
  }
}

// Confeti: plaquitas de colores que salen de un punto, frenan con el aire y caen girando
export class Confetti {
  constructor({ n = 300, seed = 2, origin = [0, 0, 0], t0 = 0, speed = [30, 90], up = 40, dir = [0, 1, 0], spread = 0.9, gravity = -30, drag = 2.2, size = [1.0, 0.6], colors = null, life = 4 } = {}) {
    const cols = colors || [[0.9, 0.1, 0.12], [0.1, 0.7, 0.25], [1, 0.8, 0.15], [0.95, 0.95, 0.95], [0.2, 0.45, 0.95]];
    const geo = new THREE.PlaneGeometry(size[0], size[1]);
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3, emissive: 0x111111 });
    this.mesh = new THREE.InstancedMesh(geo, mat, n); this.mesh.frustumCulled = false;
    const rng = mulberry32(seed); const dn = new THREE.Vector3(...dir).normalize();
    this.parts = [];
    for (let i = 0; i < n; i++) {
      const r = new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).normalize();
      const v = r.multiplyScalar(spread).add(dn).normalize().multiplyScalar(speed[0] + rng() * (speed[1] - speed[0]));
      v.y += up * (0.5 + rng() * 0.5);
      const c = cols[i % cols.length]; this.mesh.setColorAt(i, new THREE.Color(...c));
      this.parts.push({ v, o: new THREE.Vector3(origin[0] + (rng() - 0.5) * 3, origin[1] + (rng() - 0.5) * 3, origin[2] + (rng() - 0.5) * 3), w: [rng() * 14 - 7, rng() * 14 - 7, rng() * 14 - 7], ph: rng() * 6.28, delay: rng() * 0.08, sway: 2 + rng() * 4 });
    }
    this.t0 = t0; this.g = gravity; this.k = drag; this.life = life;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  update(t) {
    const k = this.k;
    this.parts.forEach((q, i) => {
      const d = Math.max(0, t - this.t0 - q.delay);
      const ek = (1 - Math.exp(-k * d)) / k;
      // terminal: con arrastre, la gravedad da velocidad límite g/k
      const vy = this.g / k;
      this._p.set(q.o.x + q.v.x * ek + Math.sin(d * 3 + q.ph) * q.sway * smoothstep(0.3, 1.5, d),
        q.o.y + q.v.y * ek + vy * (d - ek),
        q.o.z + q.v.z * ek + Math.cos(d * 2.6 + q.ph) * q.sway * 0.6 * smoothstep(0.3, 1.5, d));
      this._e.set(q.w[0] * d + q.ph, q.w[1] * d, q.w[2] * d);
      this._q.setFromEuler(this._e);
      const sc = t - this.t0 - q.delay < 0 ? 0 : 1 - smoothstep(this.life * 0.8, this.life, d);
      this._s.set(sc, sc, sc);
      this._m.compose(this._p, this._q, this._s); this.mesh.setMatrixAt(i, this._m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Fuegos artificiales: bursts = [{t0, pos:[x,y,z], color:[r,g,b], n, speed, rise}]
export class Fireworks {
  constructor({ bursts = [], seed = 9, trail = 4, gravity = -26, drag = 1.6, size = 3.2, intensity = 3.5 } = {}) {
    this.bursts = bursts.map((b, k) => ({ n: 90, speed: 70, rise: 0.7, ...b, k }));
    const total = this.bursts.reduce((s, b) => s + b.n * trail + 6, 0);
    this.sys = new PointSystem(total, { texture: spk(), scale: 420 });
    this.obj = this.sys.points; this.trail = trail; this.g = gravity; this.drag = drag; this.size = size; this.intensity = intensity;
    const rng = mulberry32(seed);
    this.bursts.forEach(b => {
      b.dirs = [];
      for (let i = 0; i < b.n; i++) {
        const u = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(1 - u * u);
        b.dirs.push([r * Math.cos(a), u, r * Math.sin(a), 0.85 + rng() * 0.3, rng()]);
      }
      b.start = b.start || [b.pos[0] + (rng() - 0.5) * 20, b.pos[1] - 140, b.pos[2]];
    });
    this.lightK = 0;
  }
  update(t) {
    const s = this.sys; let i = 0; let flash = 0;
    const put = (x, y, z, sz, a, c, I) => { s.pos[i * 3] = x; s.pos[i * 3 + 1] = y; s.pos[i * 3 + 2] = z; s.size[i] = sz; s.alpha[i] = a; s.col[i * 3] = c[0] * I; s.col[i * 3 + 1] = c[1] * I; s.col[i * 3 + 2] = c[2] * I; s.rot[i] = 0; i++; };
    for (const b of this.bursts) {
      const tr = t - (b.t0 - b.rise); // cohete subiendo
      for (let j = 0; j < 6; j++) {
        const tj = tr - j * 0.025;
        if (tj > 0 && t < b.t0) { const u = Math.min(1, tj / b.rise); const e = 1 - Math.pow(1 - u, 2); put(b.start[0] + (b.pos[0] - b.start[0]) * e, b.start[1] + (b.pos[1] - b.start[1]) * e, b.start[2] + (b.pos[2] - b.start[2]) * e, this.size * (1 - j * 0.12), 1 - j * 0.15, [1, 0.85, 0.6], this.intensity * 0.8); }
        else put(0, -9999, 0, 0, 0, [0, 0, 0], 0);
      }
      const d = t - b.t0;
      if (d > 0) flash = Math.max(flash, Math.exp(-d * 5));
      for (let p = 0; p < b.n; p++) {
        const q = b.dirs[p];
        for (let k = 0; k < this.trail; k++) {
          const dd = d - k * 0.045;
          if (dd <= 0 || d > 3.2) { put(0, -9999, 0, 0, 0, [0, 0, 0], 0); continue; }
          const ek = (1 - Math.exp(-this.drag * dd)) / this.drag;
          const sp = b.speed * q[3];
          const fade = Math.exp(-dd * 0.9) * (1 - smoothstep(1.6, 2.6, dd));
          const tw = dd > 1.0 ? (0.5 + 0.5 * Math.sin(dd * 40 + q[4] * 30)) : 1;
          const c = dd < 0.12 ? [1, 1, 1] : b.color;
          put(b.pos[0] + q[0] * sp * ek, b.pos[1] + q[1] * sp * ek + 0.5 * this.g * dd * dd, b.pos[2] + q[2] * sp * ek,
            this.size * (k === 0 ? 1 : 0.7 - k * 0.12) * (dd < 0.1 ? 1.8 : 1), fade * tw * (k === 0 ? 1 : 0.5 / k), c, this.intensity);
        }
      }
    }
    s.commit();
    this.flash = flash;
  }
}

// Hojas de papel volando (instanciadas, con rayitas). Se pueden ralentizar con timeScale.
export class Papers {
  constructor({ n = 40, seed = 4, origin = [0, 20, 0], t0 = 0, speed = [15, 45], up = 30, gravity = -12, drag = 1.4, spin = 5, area = [3, 3, 3] } = {}) {
    const tex = pixTexture(12, 16, (ctx) => { ctx.fillStyle = '#f6f4ec'; ctx.fillRect(0, 0, 12, 16); ctx.fillStyle = '#8fb0d8'; for (let y = 3; y < 16; y += 2) ctx.fillRect(1, y, 10, 1); ctx.fillStyle = '#e07a7a'; ctx.fillRect(2, 0, 1, 16); });
    const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9 });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.2, 5.6), mat, n); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    const rng = mulberry32(seed);
    this.parts = [];
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(rng() * 2 - 1, 0.3 + rng(), rng() * 2 - 1).normalize().multiplyScalar(speed[0] + rng() * (speed[1] - speed[0]));
      v.y += up * rng();
      this.parts.push({ v, o: new THREE.Vector3(origin[0] + (rng() - 0.5) * area[0], origin[1] + (rng() - 0.5) * area[1], origin[2] + (rng() - 0.5) * area[2]), w: [(rng() - 0.5) * spin, (rng() - 0.5) * spin, (rng() - 0.5) * spin], ph: rng() * 6.28 });
    }
    this.t0 = t0; this.g = gravity; this.k = drag;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(1, 1, 1);
  }
  update(t) {
    const k = this.k;
    this.parts.forEach((q, i) => {
      const d = Math.max(0, t - this.t0);
      const ek = (1 - Math.exp(-k * d)) / k;
      this._p.set(q.o.x + q.v.x * ek + Math.sin(d * 1.7 + q.ph) * 3 * smoothstep(0.2, 1, d), q.o.y + q.v.y * ek + (this.g / k) * (d - ek), q.o.z + q.v.z * ek + Math.cos(d * 1.3 + q.ph) * 2 * smoothstep(0.2, 1, d));
      this._e.set(q.w[0] * d + q.ph, q.w[1] * d, q.w[2] * d + Math.sin(d * 2 + q.ph) * 0.6);
      this._q.setFromEuler(this._e);
      this._s.setScalar(t < this.t0 ? 0 : 1);
      this._m.compose(this._p, this._q, this._s); this.mesh.setMatrixAt(i, this._m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Anillos de onda (sonido del timbre / impacto). update(t) con t0 y periodo
export class ShockRings {
  constructor({ n = 4, color = [1, 0.85, 0.5], intensity = 2, radius = 30, period = 0.22, life = 0.6, t0 = 0, width = 0.08 } = {}) {
    this.g = new THREE.Group(); this.rings = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(1 - width, 1, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(color[0] * intensity, color[1] * intensity, color[2] * intensity), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      this.g.add(m); this.rings.push(m);
    }
    Object.assign(this, { radius, period, life, t0, n });
  }
  update(t, on = 1) {
    this.rings.forEach((m, i) => {
      const d = t - this.t0 - i * this.period;
      if (d < 0 || on <= 0) { m.visible = false; return; }
      const u = (d % (this.period * this.n)) / this.life;
      m.visible = u < 1;
      const s = 2 + this.radius * Ease_out(u);
      m.scale.set(s, s, s);
      m.material.opacity = (1 - u) * on;
    });
  }
}
function Ease_out(u) { return 1 - Math.pow(1 - clamp(u), 3); }

// Nube de polvo de nieve (puff) para aterrizajes/saltos: puntos suaves que se expanden y desvanecen
export class SnowPuff {
  constructor({ n = 60, seed = 3, origin = [0, 0, 0], t0 = 0, radius = 30, rise = 12, life = 1.6, size = [6, 14], color = [1, 1, 1], intensity = 0.85 } = {}) {
    this.sys = new PointSystem(n, { texture: dot(), scale: 300, blending: THREE.NormalBlending });
    this.sys.mat.blending = THREE.CustomBlending; this.sys.mat.blendSrc = THREE.OneFactor; this.sys.mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    this.obj = this.sys.points;
    const rng = mulberry32(seed);
    this.p = [];
    for (let i = 0; i < n; i++) { const a = rng() * Math.PI * 2, r = 0.3 + rng() * 0.7; this.p.push({ dx: Math.cos(a) * r, dz: Math.sin(a) * r, up: rng(), s: size[0] + rng() * (size[1] - size[0]), l: life * (0.6 + rng() * 0.5) }); }
    Object.assign(this, { origin, t0, radius, rise, color, intensity });
  }
  update(t) {
    const s = this.sys;
    this.p.forEach((q, i) => {
      const d = t - this.t0; const u = clamp(d / q.l);
      const e = 1 - Math.pow(1 - u, 3);
      s.pos[i * 3] = this.origin[0] + q.dx * this.radius * e; s.pos[i * 3 + 1] = this.origin[1] + q.up * this.rise * e + 2; s.pos[i * 3 + 2] = this.origin[2] + q.dz * this.radius * e;
      s.size[i] = q.s * (0.5 + e); s.alpha[i] = d < 0 ? 0 : (1 - u) * 0.8;
      s.col[i * 3] = this.color[0] * this.intensity; s.col[i * 3 + 1] = this.color[1] * this.intensity; s.col[i * 3 + 2] = this.color[2] * this.intensity; s.rot[i] = 0;
    });
    s.commit();
  }
}

// Haz de luz volumétrico falso (plano aditivo con degradado), p.ej. luz entrando por una ventana
export function makeLightShaft(w = 30, h = 120, color = [1, 0.85, 0.6], intensity = 0.25) {
  const tex = pixTexture(32, 128, (ctx, W, H) => {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const g2 = ctx.createLinearGradient(0, 0, W, 0); g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(0.25, 'rgba(0,0,0,0)'); g2.addColorStop(0.75, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
  });
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(color[0] * intensity, color[1] * intensity, color[2] * intensity), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  m.geometry.translate(0, -h / 2, 0);
  return m;
}

// Cielo de atardecer/hora azul para escenas de nieve (gradiente + estrellas opcionales)
export function makeDuskSky({ top = '#0d1a3c', mid = '#3a3f7a', horizon = '#f0a070', glow = '#ffd2a0', stars = 0.6, sunDir = [0.2, 0.02, -1] } = {}) {
  const uniforms = { uTop: { value: new THREE.Color(top) }, uMid: { value: new THREE.Color(mid) }, uHor: { value: new THREE.Color(horizon) }, uGlow: { value: new THREE.Color(glow) }, uStars: { value: stars }, uSun: { value: new THREE.Vector3(...sunDir).normalize() }, uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w*0.99999; }',
    fragmentShader: `uniform vec3 uTop, uMid, uHor, uGlow, uSun; uniform float uStars, uTime; varying vec3 vDir;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      void main(){ vec3 d = normalize(vDir); float y = d.y;
        vec3 c = mix(uHor, uMid, smoothstep(-0.02, 0.22, y)); c = mix(c, uTop, smoothstep(0.18, 0.75, y));
        c = mix(c, uHor * 0.55, smoothstep(0.0, -0.25, y));
        float s = max(dot(d, uSun), 0.0); c += uGlow * (pow(s, 6.0) * 0.55 + pow(s, 40.0) * 0.6) * smoothstep(-0.1, 0.1, y + 0.05);
        if (uStars > 0.0) { vec3 q = floor(d * 380.0); float r = h(q); float tw = 0.6 + 0.4 * sin(uTime * 3.0 + r * 40.0);
          c += vec3(1.0, 0.95, 0.85) * step(0.9975, r) * smoothstep(0.15, 0.5, y) * uStars * tw * 1.3; }
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), mat);
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  mesh.userData.update = (t, camera) => { uniforms.uTime.value = t; mesh.position.copy(camera.position); };
  return mesh;
}
