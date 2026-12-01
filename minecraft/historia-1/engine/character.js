// Personaje de Minecraft armado desde una skin 64x64 (capas base y exterior), con pivotes para animar.
import * as THREE from './three.module.js';
import { blockMats } from './blocks.js';

const S = 1 / 16;

// Caja con UV de skin. Esquinas en orden TL, TR, BL, BR vistas desde afuera.
function skinBox(w, h, d, u, v, inflate, mat) {
  const X = w * S / 2 + inflate, Y = h * S / 2 + inflate, Z = d * S / 2 + inflate;
  const faces = [
    { c: [[-X, Y, Z], [X, Y, Z], [-X, -Y, Z], [X, -Y, Z]], r: [u + d, v + d, w, h], n: [0, 0, 1] },              // frente
    { c: [[X, Y, -Z], [-X, Y, -Z], [X, -Y, -Z], [-X, -Y, -Z]], r: [u + 2 * d + w, v + d, w, h], n: [0, 0, -1] }, // espalda
    { c: [[-X, Y, -Z], [-X, Y, Z], [-X, -Y, -Z], [-X, -Y, Z]], r: [u, v + d, d, h], n: [-1, 0, 0] },              // derecha
    { c: [[X, Y, Z], [X, Y, -Z], [X, -Y, Z], [X, -Y, -Z]], r: [u + d + w, v + d, d, h], n: [1, 0, 0] },           // izquierda
    { c: [[-X, Y, -Z], [X, Y, -Z], [-X, Y, Z], [X, Y, Z]], r: [u + d, v, w, d], n: [0, 1, 0] },                   // arriba
    { c: [[-X, -Y, Z], [X, -Y, Z], [-X, -Y, -Z], [X, -Y, -Z]], r: [u + d + w, v, w, d], n: [0, -1, 0] },          // abajo
  ];
  const pos = [], uv = [], nor = [], idx = [];
  faces.forEach((f, i) => {
    const [ru, rv, rw, rh] = f.r;
    const uvs = [[ru, rv], [ru + rw, rv], [ru, rv + rh], [ru + rw, rv + rh]];
    f.c.forEach((p, k) => { pos.push(...p); nor.push(...f.n); uv.push(uvs[k][0] / 64, 1 - uvs[k][1] / 64); });
    const b = i * 4; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return new THREE.Mesh(g, mat);
}

function part(parent, w, h, d, base, over, mats, pivot, offset, inflate) {
  const piv = new THREE.Group(); piv.position.set(pivot[0] * S, pivot[1] * S, pivot[2] * S);
  const a = skinBox(w, h, d, base[0], base[1], 0, mats.base); a.position.set(offset[0] * S, offset[1] * S, offset[2] * S);
  const b = skinBox(w, h, d, over[0], over[1], inflate, mats.over); b.position.copy(a.position);
  piv.add(a, b); parent.add(piv); return piv;
}

function emojiTexture(e) {
  const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d');
  g.font = '120px "Noto Color Emoji"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 80, 88);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const emojiCache = {};

const ITEM_COLORS = { reloj: 0xf2c230, esmeralda: 0x2fd36a, papel: 0xf4f1e6 };

export class Character {
  constructor(skinTex, slim, opts = {}) {
    const mats = {
      base: new THREE.MeshLambertMaterial({ map: skinTex, alphaTest: 0.5 }),
      over: new THREE.MeshLambertMaterial({ map: skinTex, alphaTest: 0.5 }),
    };
    this.root = new THREE.Group();
    this.body = new THREE.Group(); this.root.add(this.body);   // se inclina al acostarse
    const aw = slim ? 3 : 4;
    this.legR = part(this.body, 4, 12, 4, [0, 16], [0, 32], mats, [-2, 12, 0], [0, -6, 0], 0.25 * S);
    this.legL = part(this.body, 4, 12, 4, [16, 48], [0, 48], mats, [2, 12, 0], [0, -6, 0], 0.25 * S);
    this.torso = part(this.body, 8, 12, 4, [16, 16], [16, 32], mats, [0, 18, 0], [0, 0, 0], 0.25 * S);
    this.armR = part(this.body, aw, 12, 4, [40, 16], [40, 32], mats, [-(4 + aw / 2), 22, 0], [0, -4, 0], 0.25 * S);
    this.armL = part(this.body, aw, 12, 4, [32, 48], [48, 48], mats, [4 + aw / 2, 22, 0], [0, -4, 0], 0.25 * S);
    this.head = part(this.body, 8, 8, 8, [0, 0], [32, 0], mats, [0, 24, 0], [0, 4, 0], 0.5 * S);
    // sombra redonda bajo los pies
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.28, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.012; this.root.add(sh); this.shadow = sh;
    if (opts.tophat) {
      const hat = new THREE.Group(); const black = new THREE.MeshLambertMaterial({ color: 0x1a1718 });
      const brim = new THREE.Mesh(new THREE.BoxGeometry(11 * S, 1 * S, 11 * S), black); brim.position.y = 8.6 * S;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(8.4 * S, 7 * S, 8.4 * S), black); crown.position.y = 12.6 * S;
      const band = new THREE.Mesh(new THREE.BoxGeometry(8.6 * S, 1.2 * S, 8.6 * S), new THREE.MeshLambertMaterial({ color: 0xdff3ea })); band.position.y = 9.8 * S;
      hat.add(brim, crown, band); this.head.add(hat); this.hat = hat;
      this.hatHand = hat.clone(); this.hatHand.scale.setScalar(0.8); this.hatHand.rotation.x = Math.PI / 2;
      this.hatHand.position.set(0, -12 * S, 3 * S); this.hatHand.visible = false; this.armL.add(this.hatHand);
    }
    // objetos en la mano derecha
    this.items = {};
    for (const [k, col] of Object.entries(ITEM_COLORS)) {
      const geo = k === 'papel' ? new THREE.BoxGeometry(5 * S, 0.4 * S, 6 * S) : new THREE.BoxGeometry(3 * S, 3 * S, k === 'reloj' ? 1 * S : 3 * S);
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.25 }));
      m.position.set(0, -11.5 * S, 2.5 * S); m.visible = false; this.armR.add(m); this.items[k] = m;
    }
    const tnt = new THREE.Mesh(new THREE.BoxGeometry(6 * S, 6 * S, 6 * S), blockMats('tnt'));
    tnt.position.set(0, -12 * S, 3 * S); tnt.visible = false; this.armR.add(tnt); this.items.tnt = tnt;
    // emoji arriba de la cabeza
    this.emoji = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.emoji.renderOrder = 10; this.emoji.visible = false; this.root.add(this.emoji);
    this.yaw = 0; this.x = 0; this.z = 0;
  }
  setEmoji(e, k) {
    if (!e || k <= 0) { this.emoji.visible = false; return; }
    if (!emojiCache[e]) emojiCache[e] = emojiTexture(e);
    this.emoji.material.map = emojiCache[e]; this.emoji.material.needsUpdate = true; this.emoji.visible = true;
    const s = 0.62 * Math.min(1, k) * (1 + 0.25 * Math.max(0, 1 - k * 1.4));
    this.emoji.scale.set(s, s, 1); this.emoji.position.set(0, 2.62 + (this.hat && this.hat.visible ? 0.32 : 0), 0);
  }
  headWorld() { return new THREE.Vector3(this.x, 1.75, this.z); }
}
