// Rig de personaje estilo Minecraft con extremidades flexibles (codos, rodillas, cintura).
// Unidades: 1 = 1 píxel de skin (1/16 de bloque). El personaje mira hacia +Z.
import * as THREE from 'three';
import { DEG, clamp, smoothstep } from './util.js';

export const B = { root: 0, hips: 1, spine: 2, head: 3, armRU: 4, armRL: 5, armLU: 6, armLL: 7, legRU: 8, legRL: 9, legLU: 10, legLL: 11 };

function lin(y, a, b) { return clamp((y - a) / (b - a)); }

// ---- Pesos de skinning por parte ----
const W = {
  head: () => [[B.head, 1]],
  body: y => { const s = lin(y, 16, 20); return [[B.hips, 1 - s], [B.spine, s]]; },
  armR: (y, top) => { const e = top - 6; const l = lin(y, e + 1.5, e - 1.5); return [[B.armRU, 1 - l], [B.armRL, l]]; },
  armL: (y, top) => { const e = top - 6; const l = lin(y, e + 1.5, e - 1.5); return [[B.armLU, 1 - l], [B.armLL, l]]; },
  legR: y => { const l = lin(y, 7.5, 4.5); return [[B.legRU, 1 - l], [B.legRL, l]]; },
  legL: y => { const l = lin(y, 7.5, 4.5); return [[B.legLU, 1 - l], [B.legLL, l]]; },
};

export function playerParts(slim = true) {
  const aw = slim ? 3 : 4;
  const atop = slim ? 23.5 : 24;
  return [
    { name: 'head', uv: [0, 0], ouv: [32, 0], size: [8, 8, 8], min: [-4, 24, -4], infl: 0.5, segY: 1, w: W.head, center: [0, 28, 0] },
    { name: 'body', uv: [16, 16], ouv: [16, 32], size: [8, 12, 4], min: [-4, 12, -2], infl: 0.25, segY: 12, w: W.body, center: [0, 18, 0] },
    { name: 'armR', uv: [40, 16], ouv: [40, 32], size: [aw, 12, 4], min: [-4 - aw, atop - 12, -2], infl: 0.25, segY: 12, w: y => W.armR(y, atop), center: [-4 - aw / 2, atop - 6, 0], top: atop },
    { name: 'armL', uv: [32, 48], ouv: [48, 48], size: [aw, 12, 4], min: [4, atop - 12, -2], infl: 0.25, segY: 12, w: y => W.armL(y, atop), center: [4 + aw / 2, atop - 6, 0], top: atop },
    { name: 'legR', uv: [0, 16], ouv: [0, 32], size: [4, 12, 4], min: [-4, 0, -2], infl: 0.25, segY: 12, w: W.legR, center: [-2, 6, 0] },
    { name: 'legL', uv: [16, 48], ouv: [0, 48], size: [4, 12, 4], min: [0, 0, -2], infl: 0.25, segY: 12, w: W.legL, center: [2, 6, 0] },
  ];
}

// Deformación "musculoso" (morph target relativo) en espacio de bind
function buffDelta(part, x, y, z) {
  const c = part.center;
  switch (part.name) {
    case 'body': {
      const f = smoothstep(13, 22, y);
      return [x * (0.10 + 0.32 * f), (y - 18) * 0.04, z * (0.18 + 0.55 * f) + 0.25 * f];
    }
    case 'armR': case 'armL': {
      const top = part.top;
      const bic = Math.exp(-Math.pow((y - (top - 4.2)) / 3.2, 2));
      const fore = Math.exp(-Math.pow((y - (top - 9)) / 2.6, 2));
      const k = 0.35 + 0.55 * bic + 0.25 * fore;
      return [(x - c[0]) * k, 0, z * (k * 0.9)];
    }
    case 'legR': case 'legL':
      return [(x - c[0]) * 0.16, 0, z * 0.16];
    default:
      return [0, 0, 0];
  }
}

// Construye la geometría de una caja con UVs de skin, subdividida en Y para doblarse.
function addBox(acc, part, tex, uvOrigin, infl, opts = {}) {
  const [u, v] = uvOrigin;
  const [w, h, d] = part.size;
  const x0 = part.min[0] - infl, y0 = part.min[1] - infl, z0 = part.min[2] - infl;
  const Wd = w + 2 * infl, H = h + 2 * infl, D = d + 2 * infl;
  const TW = tex.w, TH = tex.h;
  const segY = part.segY;
  const eps = 0.0015;
  const faces = [
    // origen, U, V, tx0, tx1, ty0(t=0), ty1(t=1), segV
    { o: [x0, y0, z0 + D], U: [Wd, 0, 0], V: [0, H, 0], tx: [u + d, u + d + w], ty: [v + d + h, v + d], seg: segY, n: 'front' },
    { o: [x0 + Wd, y0, z0], U: [-Wd, 0, 0], V: [0, H, 0], tx: [u + 2 * d + w, u + 2 * d + 2 * w], ty: [v + d + h, v + d], seg: segY, n: 'back' },
    { o: [x0, y0, z0], U: [0, 0, D], V: [0, H, 0], tx: [u, u + d], ty: [v + d + h, v + d], seg: segY, n: 'right' },
    { o: [x0 + Wd, y0, z0 + D], U: [0, 0, -D], V: [0, H, 0], tx: [u + d + w, u + 2 * d + w], ty: [v + d + h, v + d], seg: segY, n: 'left' },
    { o: [x0, y0 + H, z0 + D], U: [Wd, 0, 0], V: [0, 0, -D], tx: [u + d, u + d + w], ty: [v + d, v], seg: 1, n: 'top' },
    { o: [x0, y0, z0], U: [Wd, 0, 0], V: [0, 0, D], tx: [u + d + w, u + d + 2 * w], ty: [v, v + d], seg: 1, n: 'bottom' },
  ];
  for (const f of faces) {
    if (opts.skipFaces && opts.skipFaces.includes(f.n)) continue;
    const nrm = new THREE.Vector3().crossVectors(new THREE.Vector3(...f.U), new THREE.Vector3(...f.V)).normalize();
    const base = acc.pos.length / 3;
    const segU = 1;
    for (let j = 0; j <= f.seg; j++) {
      // filas en Y: para caras laterales usamos posiciones por píxel de textura (con inflado repartido)
      const t = j / f.seg;
      for (let i = 0; i <= segU; i++) {
        const s = i / segU;
        const px = f.o[0] + f.U[0] * s + f.V[0] * t;
        const py = f.o[1] + f.U[1] * s + f.V[1] * t;
        const pz = f.o[2] + f.U[2] * s + f.V[2] * t;
        acc.pos.push(px, py, pz);
        acc.nrm.push(nrm.x, nrm.y, nrm.z);
        let tx = f.tx[0] + (f.tx[1] - f.tx[0]) * s;
        let ty = f.ty[0] + (f.ty[1] - f.ty[0]) * t;
        // inset para evitar sangrado de texels vecinos
        tx += (s < 0.5 ? eps : -eps) * Math.sign(f.tx[1] - f.tx[0]);
        ty += (t < 0.5 ? eps : -eps) * Math.sign(f.ty[1] - f.ty[0]);
        acc.uv.push(tx / TW, 1 - ty / TH);
        // pesos: usar la Y sin inflado (proyectada al rango base)
        const yb = clamp(py, part.min[1], part.min[1] + h);
        const ws = part.w(yb);
        const si = [0, 0, 0, 0], sw = [0, 0, 0, 0];
        ws.slice(0, 4).forEach(([bi, ww], k) => { si[k] = bi; sw[k] = ww; });
        acc.si.push(...si); acc.sw.push(...sw);
        const bd = buffDelta(part, px, py, pz);
        acc.buff.push(...bd);
        acc.partId.push(opts.partIndex || 0);
      }
    }
    for (let j = 0; j < f.seg; j++) {
      for (let i = 0; i < segU; i++) {
        const a = base + j * (segU + 1) + i;
        const b = a + 1, c = a + (segU + 1), dd = c + 1;
        acc.idx.push(a, b, dd, a, dd, c);
      }
    }
  }
}

function newAcc() { return { pos: [], nrm: [], uv: [], si: [], sw: [], buff: [], idx: [], partId: [] }; }
function accToGeometry(acc) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(acc.nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(acc.si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(acc.sw, 4));
  g.setAttribute('partId', new THREE.Float32BufferAttribute(acc.partId, 1));
  g.morphAttributes.position = [new THREE.Float32BufferAttribute(acc.buff, 3)];
  g.morphTargetsRelative = true;
  g.setIndex(acc.idx);
  return g;
}

// Inyección de shader común: tinte de daño, "gelatina" (wobble) y disolución de aparición.
export function patchCharMaterial(mat, shared) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWobble = shared.uWobble;
    sh.uniforms.uTime = shared.uTime;
    sh.uniforms.uHurt = shared.uHurt;
    sh.uniforms.uReveal = shared.uReveal || { value: 1 };
    sh.uniforms.uRevealColor = shared.uRevealColor || { value: new THREE.Color(1, 0.8, 0.3) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uWobble; uniform float uTime; varying vec3 vObjPos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vObjPos = position;
        if (uWobble > 0.0) {
          float wy = position.y;
          transformed.x += sin(wy * 0.35 + uTime * 23.0) * uWobble * (0.4 + wy / 32.0);
          transformed.z += cos(wy * 0.31 + uTime * 19.0) * uWobble * 0.6 * (0.4 + wy / 32.0);
          transformed.y += sin(uTime * 17.0 + position.x * 0.4) * uWobble * 0.25;
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uHurt; uniform float uReveal; uniform vec3 uRevealColor; varying vec3 vObjPos;
        float rh(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9898,78.233,37.719))) * 43758.5453); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float revealEdge = 0.0;
        if (uReveal < 0.999) {
          float hgt = (vObjPos.y + 2.0) / 36.0;
          float n = rh(vObjPos * 1.0 + 0.5) * 0.25;
          float thr = hgt + n;
          float r = uReveal * 1.3 - 0.05;
          if (thr > r) discard;
          revealEdge = 1.0 - smoothstep(0.0, 0.12, r - thr);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uHurt;
        totalEmissiveRadiance += uRevealColor * revealEdge * 4.0;`);
  };
  mat.customProgramCacheKey = () => 'char-' + (shared.key || '');
  return mat;
}

export class Character {
  constructor({ skinCanvas, slim = true, name = 'char', overlay = true, emissiveCanvas = null, castShadow = true, roughness = 0.82 }) {
    this.name = name;
    this.group = new THREE.Group();
    this.group.name = name;
    this.slim = slim;
    this.parts = playerParts(slim);
    this.skinCanvas = skinCanvas;
    this.texture = new THREE.CanvasTexture(skinCanvas);
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.shared = { uWobble: { value: 0 }, uTime: { value: 0 }, uHurt: { value: new THREE.Color(0, 0, 0) }, uReveal: { value: 1 }, key: name };

    // Huesos
    const mk = (n, p) => { const b = new THREE.Bone(); b.name = n; b.position.set(...p); return b; };
    const top = this.parts[2].top;
    const armCx = slim ? 5.5 : 6;
    this.bones = {};
    const bl = [];
    const add = (key, n, p, parent) => { const b = mk(n, p); this.bones[key] = b; bl[B[key]] = b; if (parent) parent.add(b); return b; };
    const root = add('root', 'root', [0, 0, 0]);
    const hips = add('hips', 'hips', [0, 12, 0], root);
    const spine = add('spine', 'spine', [0, 6, 0], hips);
    add('head', 'head', [0, 6, 0], spine);
    const sh = top - 2; // altura del hombro
    const aRU = add('armRU', 'armRU', [-5, sh - 18, 0], spine);
    add('armRL', 'armRL', [-(armCx - 5), -4, 0], aRU);
    const aLU = add('armLU', 'armLU', [5, sh - 18, 0], spine);
    add('armLL', 'armLL', [(armCx - 5), -4, 0], aLU);
    const lRU = add('legRU', 'legRU', [-2, 0, 0], hips);
    add('legRL', 'legRL', [0, -6, 0], lRU);
    const lLU = add('legLU', 'legLU', [2, 0, 0], hips);
    add('legLL', 'legLL', [0, -6, 0], lLU);
    this.boneList = bl;
    this.bindPositions = bl.map(b => b.position.clone());
    this.group.add(root);
    this.group.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(bl);

    const tex = { w: 64, h: 64 };
    // Malla base
    const accB = newAcc();
    this.parts.forEach((p, i) => addBox(accB, p, tex, p.uv, 0, { partIndex: i }));
    this.baseGeo = accToGeometry(accB);
    this.baseMat = patchCharMaterial(new THREE.MeshStandardMaterial({ map: this.texture, roughness, metalness: 0.0 }), this.shared);
    if (emissiveCanvas) {
      this.emissiveTex = new THREE.CanvasTexture(emissiveCanvas);
      this.emissiveTex.magFilter = THREE.NearestFilter; this.emissiveTex.minFilter = THREE.NearestFilter; this.emissiveTex.generateMipmaps = false;
      this.emissiveTex.colorSpace = THREE.SRGBColorSpace;
      this.baseMat.emissiveMap = this.emissiveTex;
      this.baseMat.emissive = new THREE.Color(0, 0, 0);
    }
    this.base = new THREE.SkinnedMesh(this.baseGeo, this.baseMat);
    this.base.frustumCulled = false;
    this.base.castShadow = castShadow; this.base.receiveShadow = true;
    this.group.add(this.base);
    this.base.bind(this.skeleton);

    // Capa exterior (overlay)
    if (overlay) {
      const accO = newAcc();
      this.parts.forEach((p, i) => addBox(accO, p, tex, p.ouv, p.infl, { partIndex: i }));
      this.overGeo = accToGeometry(accO);
      this.overMat = patchCharMaterial(new THREE.MeshStandardMaterial({ map: this.texture, roughness, metalness: 0.0, alphaTest: 0.5, side: THREE.DoubleSide }), this.shared);
      if (this.emissiveTex) { this.overMat.emissiveMap = this.emissiveTex; this.overMat.emissive = new THREE.Color(0, 0, 0); }
      this.over = new THREE.SkinnedMesh(this.overGeo, this.overMat);
      this.over.frustumCulled = false;
      this.over.castShadow = castShadow; this.over.receiveShadow = true;
      this.group.add(this.over);
      this.over.bind(this.skeleton);
    }

    // Sockets para objetos
    this.sockets = {};
    const sock = (n, boneKey, p) => { const o = new THREE.Object3D(); o.name = n; o.position.set(...p); this.bones[boneKey].add(o); this.sockets[n] = o; return o; };
    sock('handR', 'armRL', [0, -5.2, 0]);
    sock('handL', 'armLL', [0, -5.2, 0]);
    sock('headTop', 'head', [0, 8, 0]);
    sock('face', 'head', [0, 4, 4.6]);
    sock('chest', 'spine', [0, 2, 2.4]);
    sock('back', 'spine', [0, 1, -2.4]);
    this.buffAmount = 0;
    this.armorMesh = null;
  }

  meshes() { return [this.base, this.over, this.armorMesh].filter(Boolean); }

  setBuff(a) {
    this.buffAmount = a;
    for (const m of this.meshes()) m.morphTargetInfluences[0] = a;
    // separar hombros al crecer
    const sh = this.bindPositions[B.armRU];
    this.bones.armRU.position.x = sh.x - 1.7 * a;
    this.bones.armLU.position.x = -sh.x + 1.7 * a;
    this.bones.armRU.position.y = sh.y + 0.4 * a;
    this.bones.armLU.position.y = sh.y + 0.4 * a;
    this.bones.head.position.y = this.bindPositions[B.head].y + 0.5 * a;
    this.bones.head.position.z = 0.35 * a;
    this.bones.legRU.position.x = -2 - 0.35 * a;
    this.bones.legLU.position.x = 2 + 0.35 * a;
  }

  addArmor(armorCanvas, opts = {}) {
    const tex = new THREE.CanvasTexture(armorCanvas);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    const acc = newAcc();
    const infl = { head: 1.0, body: 1.0, armR: 0.75, armL: 0.75, legR: 0.55, legL: 0.55 };
    this.parts.forEach((p, i) => {
      if (opts.skip && opts.skip.includes(p.name)) return;
      addBox(acc, p, { w: 64, h: 64 }, p.uv, infl[p.name], { partIndex: i });
    });
    const geo = accToGeometry(acc);
    this.armorShared = { uWobble: this.shared.uWobble, uTime: this.shared.uTime, uHurt: this.shared.uHurt, uReveal: { value: 1 }, uRevealColor: { value: new THREE.Color(1.0, 0.75, 0.25) }, key: this.name + '-armor' };
    const mat = patchCharMaterial(new THREE.MeshStandardMaterial({
      map: tex, metalness: 0.85, roughness: 0.66, alphaTest: 0.5, side: THREE.DoubleSide,
      envMapIntensity: opts.envMapIntensity ?? 1.4,
    }), this.armorShared);
    if (opts.emissiveCanvas) {
      const et = new THREE.CanvasTexture(opts.emissiveCanvas);
      et.magFilter = THREE.NearestFilter; et.minFilter = THREE.NearestFilter; et.generateMipmaps = false; et.colorSpace = THREE.SRGBColorSpace;
      mat.emissiveMap = et; mat.emissive = new THREE.Color(1, 0.8, 0.4); mat.emissiveIntensity = 0;
    }
    this.armorMat = mat;
    this.armorMesh = new THREE.SkinnedMesh(geo, mat);
    this.armorMesh.frustumCulled = false;
    this.armorMesh.castShadow = true; this.armorMesh.receiveShadow = true;
    this.group.add(this.armorMesh);
    this.armorMesh.bind(this.skeleton);
    this.armorMesh.morphTargetInfluences[0] = this.buffAmount;
    return this.armorMesh;
  }

  // pose: { root:{p:[x,y,z], r:[x,y,z]}, hips:[..], spine:[..], head:[..], armR:[..], elbowR:deg, armL:[..], elbowL, legR:[..], kneeR, legL:[..], kneeL }
  setPose(p) {
    const r = (bone, a) => { if (!a) { bone.rotation.set(0, 0, 0); return; } bone.rotation.set(a[0] * DEG, (a[1] || 0) * DEG, (a[2] || 0) * DEG, a[3] || 'XYZ'); };
    const bn = this.bones;
    if (p.root) {
      if (p.root.p) bn.root.position.set(...p.root.p); else bn.root.position.set(0, 0, 0);
      if (p.root.r) bn.root.rotation.set(p.root.r[0] * DEG, p.root.r[1] * DEG, p.root.r[2] * DEG, 'YXZ'); else bn.root.rotation.set(0, 0, 0);
    }
    r(bn.hips, p.hips); r(bn.spine, p.spine); r(bn.head, p.head);
    r(bn.armRU, p.armR); r(bn.armLU, p.armL); r(bn.legRU, p.legR); r(bn.legLU, p.legL);
    const e = (bone, a) => { if (a == null) bone.rotation.set(0, 0, 0); else if (typeof a === 'number') bone.rotation.set(-a * DEG, 0, 0); else bone.rotation.set(a[0] * DEG, (a[1] || 0) * DEG, (a[2] || 0) * DEG); };
    e(bn.armRL, p.elbowR); e(bn.armLL, p.elbowL);
    // rodillas doblan hacia atrás: rotación positiva en X
    const k = (bone, a) => { if (a == null) bone.rotation.set(0, 0, 0); else if (typeof a === 'number') bone.rotation.set(a * DEG, 0, 0); else bone.rotation.set(a[0] * DEG, (a[1] || 0) * DEG, (a[2] || 0) * DEG); };
    k(bn.legRL, p.kneeR); k(bn.legLL, p.kneeL);
    if (p.scale) { const s = p.scale; this.group.scale.set(s[0], s[1], s[2]); }
  }

  setTime(t) { this.shared.uTime.value = t; }
  setWobble(w) { this.shared.uWobble.value = w; }
  setHurt(a) { this.shared.uHurt.value.setRGB(0.9 * a, 0.05 * a, 0.05 * a); }
  setEmissive(color, intensity) {
    for (const m of [this.baseMat, this.overMat]) {
      if (m && m.emissiveMap) { m.emissive.set(color); m.emissiveIntensity = intensity; }
    }
  }
  updateTexture() { this.texture.needsUpdate = true; }
}

// ---- Utilidades de skins ----
export function loadImage(url) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
}
export function imageToCanvas(img, w = 64, h = 64) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0);
  return c;
}
export function cloneCanvas(src) {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0); return c;
}
