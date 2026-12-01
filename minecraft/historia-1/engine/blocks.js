// Texturas de bloques estilo Minecraft (16x16, pintadas con código) y constructor de mundo con instancias.
import * as THREE from './three.module.js';

let seed = 1234;
export function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
export function setSeed(s) { seed = s; }

function canvas(w = 16, h = 16) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function px(g, x, y, c) { g.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; g.fillRect(x, y, 1, 1); }
function jit(c, a) { const k = (rnd() - 0.5) * 2 * a; return [c[0] + k, c[1] + k, c[2] + k]; }
function noise(g, c, a, w = 16, h = 16) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px(g, x, y, jit(c, a)); }

const P = {
  grass_top(g) { noise(g, [96, 156, 58], 18); },
  grass_side(g) {
    noise(g, [134, 96, 67], 16);
    for (let x = 0; x < 16; x++) { const d = 2 + (rnd() * 3 | 0); for (let y = 0; y < d; y++) px(g, x, y, jit([96, 156, 58], 16)); }
  },
  dirt(g) { noise(g, [134, 96, 67], 18); },
  farmland(g) { noise(g, [92, 62, 40], 12); for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x++) px(g, x, y, [70, 46, 30]); },
  stone(g) { noise(g, [125, 125, 125], 14); for (let i = 0; i < 14; i++) px(g, rnd() * 16 | 0, rnd() * 16 | 0, [100, 100, 100]); },
  cobble(g) {
    noise(g, [120, 120, 120], 20);
    for (let i = 0; i < 10; i++) { const x = rnd() * 16 | 0, y = rnd() * 16 | 0; g.fillStyle = 'rgb(80,80,80)'; g.fillRect(x, y, 3, 1); g.fillRect(x, y, 1, 3); }
  },
  stonebrick(g) {
    noise(g, [122, 122, 122], 10); g.fillStyle = 'rgb(84,84,84)';
    g.fillRect(0, 7, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(7, 0, 1, 7); g.fillRect(15, 8, 1, 7); g.fillRect(3, 8, 1, 7);
  },
  planks(g) {
    noise(g, [162, 130, 78], 10); g.fillStyle = 'rgb(115,90,52)';
    for (let y = 3; y < 16; y += 4) g.fillRect(0, y, 16, 1);
    g.fillRect(5, 0, 1, 3); g.fillRect(12, 4, 1, 3); g.fillRect(2, 8, 1, 3); g.fillRect(9, 12, 1, 3);
  },
  spruce(g) {
    noise(g, [104, 78, 47], 8); g.fillStyle = 'rgb(70,50,30)';
    for (let y = 3; y < 16; y += 4) g.fillRect(0, y, 16, 1); g.fillRect(6, 0, 1, 3); g.fillRect(11, 8, 1, 3);
  },
  log_side(g) { for (let x = 0; x < 16; x++) { const c = x % 3 === 0 ? [80, 62, 38] : [104, 82, 50]; for (let y = 0; y < 16; y++) px(g, x, y, jit(c, 8)); } },
  log_top(g) { noise(g, [104, 82, 50], 6); for (let r = 2; r < 8; r += 2) { g.strokeStyle = 'rgb(150,118,70)'; g.strokeRect(8 - r, 8 - r, r * 2, r * 2); } },
  leaves(g) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if (rnd() < 0.18) continue; px(g, x, y, jit([56, 118, 40], 22)); } },
  sand(g) { noise(g, [219, 207, 163], 10); },
  gravel(g) { noise(g, [130, 124, 120], 26); },
  water(g) { noise(g, [48, 92, 200], 12); for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(160,200,255,0.8)'; g.fillRect(rnd() * 14 | 0, rnd() * 16 | 0, 3, 1); } },
  glass(g) { g.clearRect(0, 0, 16, 16); g.fillStyle = 'rgba(200,230,240,0.35)'; g.fillRect(0, 0, 16, 16); g.fillStyle = 'rgb(220,240,245)'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16); g.fillRect(3, 3, 1, 2); g.fillRect(4, 2, 1, 1); },
  quartz(g) { noise(g, [236, 230, 222], 5); g.fillStyle = 'rgb(210,204,196)'; g.fillRect(0, 15, 16, 1); g.fillRect(15, 0, 1, 16); },
  gold(g) { noise(g, [246, 208, 61], 10); g.fillStyle = 'rgb(255,250,180)'; g.fillRect(1, 1, 5, 1); g.fillRect(1, 1, 1, 4); g.fillStyle = 'rgb(200,150,30)'; g.fillRect(0, 15, 16, 1); g.fillRect(15, 0, 1, 16); },
  iron(g) { noise(g, [220, 220, 220], 6); g.fillStyle = 'rgb(170,170,170)'; for (let y = 3; y < 16; y += 5) g.fillRect(0, y, 16, 1); },
  diamond_ore(g) { P.stone(g); for (let i = 0; i < 7; i++) { const x = 2 + rnd() * 11 | 0, y = 2 + rnd() * 11 | 0; px(g, x, y, [93, 236, 245]); px(g, x + 1, y, [60, 190, 200]); px(g, x, y + 1, [160, 250, 250]); } },
  wool_red(g) { noise(g, [170, 40, 40], 10); },
  wool_white(g) { noise(g, [232, 232, 232], 8); },
  bed_top(g) { noise(g, [170, 40, 40], 8); g.fillStyle = 'rgb(235,235,235)'; g.fillRect(0, 0, 16, 5); },
  tnt_side(g) { noise(g, [200, 50, 40], 10); g.fillStyle = 'rgb(240,240,240)'; g.fillRect(0, 5, 16, 6); g.fillStyle = 'rgb(20,20,20)'; g.font = 'bold 6px monospace'; g.fillText('TNT', 2, 10); },
  tnt_top(g) { noise(g, [200, 50, 40], 8); g.fillStyle = 'rgb(60,60,60)'; g.fillRect(6, 6, 4, 4); },
  bookshelf(g) { P.planks(g); const cols = [[160, 40, 40], [40, 80, 160], [60, 130, 60], [190, 170, 60], [120, 60, 140]]; for (const y0 of [2, 9]) for (let x = 1; x < 15; x++) { const c = cols[rnd() * 5 | 0]; for (let y = y0; y < y0 + 5; y++) px(g, x, y, jit(c, 10)); } },
  crafting(g) { P.planks(g); g.fillStyle = 'rgb(90,60,35)'; g.fillRect(1, 1, 14, 14); g.fillStyle = 'rgb(170,130,80)'; g.fillRect(2, 2, 5, 5); g.fillRect(9, 2, 5, 5); g.fillRect(2, 9, 12, 5); },
  furnace(g) { P.cobble(g); g.fillStyle = 'rgb(30,30,30)'; g.fillRect(4, 8, 8, 5); g.fillStyle = 'rgb(255,140,40)'; g.fillRect(5, 10, 6, 2); },
  chest(g) { noise(g, [160, 110, 50], 8); g.fillStyle = 'rgb(80,50,20)'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(0, 6, 16, 1); g.fillStyle = 'rgb(200,200,200)'; g.fillRect(7, 5, 2, 4); },
  door(g) { P.planks(g); g.fillStyle = 'rgb(90,64,36)'; g.fillRect(2, 2, 5, 5); g.fillRect(9, 2, 5, 5); g.fillRect(2, 9, 5, 5); g.fillRect(9, 9, 5, 5); },
  trapdoor(g) { P.planks(g); g.fillStyle = 'rgb(80,56,30)'; g.fillRect(0, 0, 16, 2); g.fillRect(0, 14, 16, 2); g.fillRect(0, 0, 2, 16); g.fillRect(14, 0, 2, 16); g.fillRect(7, 0, 2, 16); },
  obsidian(g) { noise(g, [24, 16, 36], 8); },
  hedge(g) { noise(g, [40, 100, 36], 20); },
  black(g) { noise(g, [18, 18, 20], 4); },
  carpet_red(g) { noise(g, [150, 30, 36], 8); },
};

const texCache = {};
export function blockTex(name) {
  if (texCache[name]) return texCache[name];
  const c = canvas(); const g = c.getContext('2d'); setSeed(name.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) % 100000 + 1);
  P[name](g);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  texCache[name] = t; return t;
}

// tipo -> [+x, -x, +y, -y, +z, -z]
const FACES = {
  grass: ['grass_side', 'grass_side', 'grass_top', 'dirt', 'grass_side', 'grass_side'],
  log: ['log_side', 'log_side', 'log_top', 'log_top', 'log_side', 'log_side'],
  tnt: ['tnt_side', 'tnt_side', 'tnt_top', 'tnt_top', 'tnt_side', 'tnt_side'],
  crafting: ['planks', 'planks', 'crafting', 'planks', 'crafting', 'crafting'],
  furnace: ['cobble', 'cobble', 'cobble', 'cobble', 'furnace', 'cobble'],
  bookshelf: ['bookshelf', 'bookshelf', 'planks', 'planks', 'bookshelf', 'bookshelf'],
};
const matCache = {};
export function blockMats(type) {
  if (matCache[type]) return matCache[type];
  const names = FACES[type] || Array(6).fill(type);
  const transparent = ['water', 'glass'].includes(type);
  const m = names.map(n => {
    const shade = new THREE.Color(1, 1, 1);
    return new THREE.MeshLambertMaterial({
      map: blockTex(n), color: shade, transparent, opacity: type === 'water' ? 0.82 : 1,
      alphaTest: type === 'leaves' ? 0.5 : 0, side: type === 'leaves' ? THREE.DoubleSide : THREE.FrontSide,
      depthWrite: !transparent,
    });
  });
  if (type === 'leaves') m.forEach(x => x.color.setRGB(0.85, 1, 0.8));
  matCache[type] = m; return m;
}

// Mundo de bloques: sólo se dibujan las caras que se ven (como en Minecraft), unidas en pocas mallas.
const OCC = new Map(); const ALL = [];
const TRANSP = new Set(['water', 'glass', 'leaves']);
const FACEDEF = [ // [vecino, TL, TR, BL, BR, normal]
  [[1, 0, 0], [1, 1, 1], [1, 1, 0], [1, 0, 1], [1, 0, 0]],
  [[-1, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 0], [0, 0, 1]],
  [[0, 1, 0], [0, 1, 0], [1, 1, 0], [0, 1, 1], [1, 1, 1]],
  [[0, -1, 0], [0, 0, 1], [1, 0, 1], [0, 0, 0], [1, 0, 0]],
  [[0, 0, 1], [0, 1, 1], [1, 1, 1], [0, 0, 1], [1, 0, 1]],
  [[0, 0, -1], [1, 1, 0], [0, 1, 0], [1, 0, 0], [0, 0, 0]],
];
const K = (x, y, z) => `${x},${y},${z}`;
export class Blocks {
  constructor(name, alt = false) { this.group = new THREE.Group(); this.group.name = name; this.map = new Map(); this.alt = alt; ALL.push(this); }
  set(x, y, z, type) { const k = K(x, y, z); this.map.set(k, [x, y, z, type]); if (!this.alt) OCC.set(k, { g: this, type }); }
  del(x, y, z) { const k = K(x, y, z); this.map.delete(k); if (!this.alt && OCC.get(k) && OCC.get(k).g === this) OCC.delete(k); }
  fill(x0, y0, z0, x1, y1, z1, type) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) type ? this.set(x, y, z, type) : this.del(x, y, z);
  }
  build() { return this.group; }            // se arma de verdad en Blocks.buildAll()
  static buildAll() { for (const b of ALL) b.rebuild(); }
  typeAt(x, y, z) {
    if (this.alt) { const b = this.map.get(K(x, y, z)); return b ? b[3] : null; }
    const o = OCC.get(K(x, y, z)); return o ? o.type : null;
  }
  rebuild() {
    for (const m of [...this.group.children]) if (m.userData.blocks) { this.group.remove(m); m.geometry.dispose(); }
    const buckets = {};
    for (const [k, b] of this.map) {
      if (!this.alt && (!OCC.get(k) || OCC.get(k).g !== this)) continue;
      const [x, y, z, type] = b;
      FACEDEF.forEach((f, fi) => {
        const n = this.typeAt(x + f[0][0], y + f[0][1], z + f[0][2]);
        if (n && (!TRANSP.has(n) || n === type)) return;
        if (type === 'water' && fi !== 2 && n === null && y < -1) return;
        const key = type + '|' + fi; const bk = buckets[key] || (buckets[key] = { type, fi, pos: [], uv: [], nor: [], idx: [] });
        const base = bk.pos.length / 3; const top = type === 'water' ? 0.86 : 1;
        for (const c of [f[1], f[2], f[3], f[4]]) bk.pos.push(x + c[0], y + c[1] * top, z + c[2]);
        bk.uv.push(0, 1, 1, 1, 0, 0, 1, 0);
        for (let i = 0; i < 4; i++) bk.nor.push(...f[0]);
        bk.idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      });
    }
    for (const bk of Object.values(buckets)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(bk.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(bk.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(bk.uv, 2));
      g.setIndex(bk.idx);
      const m = new THREE.Mesh(g, blockMats(bk.type)[bk.fi]); m.userData.blocks = true;
      if (TRANSP.has(bk.type) && bk.type !== 'leaves') m.renderOrder = 2;
      this.group.add(m);
    }
  }
  // quita los bloques dentro de una esfera (explosión) y vuelve a armar las mallas
  blast(cx, cy, cz, r) {
    for (const [k, b] of [...this.map]) {
      if (b[1] < 0) continue;
      const d = Math.hypot(b[0] + 0.5 - cx, (b[1] + 0.5 - cy) * 1.2, b[2] + 0.5 - cz);
      if (d < r + (((b[0] * 7 + b[1] * 13 + b[2] * 5) % 10) / 10 - 0.5)) this.del(b[0], b[1], b[2]);
    }
    Blocks.buildAll();
  }
}

// Plantas en cruz (papas, flores, pasto)
const PLANT = {
  potato(g) { for (let i = 0; i < 40; i++) { const x = 3 + rnd() * 10 | 0, y = 4 + rnd() * 12 | 0; px(g, x, y, jit([60, 140, 40], 25)); } for (let i = 0; i < 4; i++) px(g, 5 + rnd() * 6 | 0, 3 + rnd() * 4 | 0, [230, 230, 120]); },
  poppy(g) { g.fillStyle = 'rgb(50,120,30)'; g.fillRect(7, 7, 2, 9); g.fillStyle = 'rgb(210,30,30)'; g.fillRect(5, 3, 6, 5); g.fillStyle = 'rgb(30,20,20)'; g.fillRect(7, 5, 2, 1); },
  dandelion(g) { g.fillStyle = 'rgb(50,120,30)'; g.fillRect(7, 8, 2, 8); g.fillStyle = 'rgb(250,220,40)'; g.fillRect(5, 4, 6, 5); },
  tallgrass(g) { for (let i = 0; i < 30; i++) { const x = 1 + rnd() * 14 | 0, y = 4 + rnd() * 12 | 0; px(g, x, y, jit([80, 150, 50], 25)); } },
};
const plantMat = {};
export function plant(type, x, z, y = 0, s = 1) {
  if (!plantMat[type]) {
    const c = canvas(); const g = c.getContext('2d'); setSeed(type.length * 999 + 3); PLANT[type](g);
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    plantMat[type] = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide });
  }
  const grp = new THREE.Group();
  for (const a of [Math.PI / 4, -Math.PI / 4]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), plantMat[type]); m.rotation.y = a; m.position.y = s / 2; grp.add(m);
  }
  grp.position.set(x + 0.5, y, z + 0.5); return grp;
}

// Lote de plantas: todas las del mismo tipo en un solo InstancedMesh (mucho más rápido)
let crossGeo = null;
function cross() {
  if (crossGeo) return crossGeo;
  const pos = [], uv = [], idx = [];
  [Math.PI / 4, -Math.PI / 4].forEach((a, k) => {
    const c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5;
    pos.push(-c, 1, s, c, 1, -s, -c, 0, s, c, 0, -s); uv.push(0, 1, 1, 1, 0, 0, 1, 0);
    const b = k * 4; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  });
  crossGeo = new THREE.BufferGeometry();
  crossGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  crossGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  crossGeo.setIndex(idx); crossGeo.computeVertexNormals();
  return crossGeo;
}
export class Plants {
  constructor() { this.by = {}; }
  add(type, x, z, y = 0, s = 1) { plant(type, 0, 0); (this.by[type] = this.by[type] || []).push([x + 0.5, y, z + 0.5, s]); }
  build(parent) {
    const m4 = new THREE.Matrix4();
    for (const [type, list] of Object.entries(this.by)) {
      const mesh = new THREE.InstancedMesh(cross(), plantMat[type], list.length);
      list.forEach((p, i) => { m4.makeScale(p[3], p[3], p[3]).setPosition(p[0], p[1], p[2]); mesh.setMatrixAt(i, m4); });
      parent.add(mesh);
    }
  }
}

export function texFromCanvas(c) {
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}
export { canvas, px, jit };
