// Efectos: chispas, escombros de cubos, lágrimas, brasas, rayos de luz, aura.
import * as THREE from 'three';
import { mulberry32, clamp, smoothstep } from './util.js';
import { sparkleTexture, softDotTexture } from './textures.js';

let _spark = null, _dot = null;
const sparkTex = () => (_spark ||= sparkleTexture(128));
const dotTex = () => (_dot ||= softDotTexture(64));

// Escala global del tamaño de los puntos: gl_PointSize va en píxeles del framebuffer, así que se
// ajusta a la resolución interna (alto * ss) para que las partículas ocupen lo mismo en prueba y en final.
export const PTS = { k: 1 };
export function setPointScale(k) { PTS.k = k; }
// ----- Sistema de puntos genérico (aditivo) -----
export class PointSystem {
  constructor(n, { texture = sparkTex(), scale = 300, blending = THREE.AdditiveBlending } = {}) {
    this.n = n;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n); this.col = new Float32Array(n * 3); this.rot = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('aRot', new THREE.BufferAttribute(this.rot, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: texture }, uScale: { value: scale * PTS.k }, uNear: { value: new THREE.Vector2(0, 0) } },
      transparent: true, depthWrite: false, blending, toneMapped: false,
      vertexShader: /* glsl */`attribute float aSize; attribute float aAlpha; attribute vec3 aColor; attribute float aRot; uniform float uScale; uniform vec2 uNear;
        varying float vA; varying vec3 vC; varying float vR;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = clamp(aSize * uScale / max(-mv.z, 1.0), 0.0, 1000.0); gl_Position = projectionMatrix*mv;
          vA = aAlpha * (uNear.y > 0.0 ? smoothstep(uNear.x, uNear.y, -mv.z) : 1.0); vC = aColor; vR = aRot; }`,
      fragmentShader: /* glsl */`uniform sampler2D map; varying float vA; varying vec3 vC; varying float vR;
        void main(){ vec2 uv = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR); uv = mat2(c,-s,s,c)*uv + 0.5;
          vec4 t = texture2D(map, uv); if (vA <= 0.001) discard; gl_FragColor = vec4(vC * t.rgb * vA * t.a, t.a * vA); }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }
  commit() { const a = this.points.geometry.attributes; a.position.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = a.aColor.needsUpdate = a.aRot.needsUpdate = true; }
}

// Chispas brillantes alrededor de un centro (twinkle)
export class Sparkles {
  constructor({ n = 40, seed = 1, center = [0, 0, 0], radius = [10, 10, 10], size = [6, 14], colors = [[1, 0.95, 0.7], [1, 1, 1], [1, 0.8, 0.4]], rate = 1.4, drift = [0, 3, 0], intensity = 2.2 } = {}) {
    this.sys = new PointSystem(n);
    this.obj = this.sys.points;
    const rng = mulberry32(seed);
    this.parts = [];
    for (let i = 0; i < n; i++) {
      this.parts.push({
        p: [(rng() * 2 - 1) * radius[0], (rng() * 2 - 1) * radius[1], (rng() * 2 - 1) * radius[2]],
        ph: rng(), sp: rate * (0.6 + rng() * 0.8), sz: size[0] + rng() * (size[1] - size[0]),
        c: colors[Math.floor(rng() * colors.length)], dr: [drift[0] * (0.5 + rng()), drift[1] * (0.5 + rng()), drift[2] * (0.5 + rng())],
        rot: rng() * 0.8,
      });
    }
    this.center = center; this.intensity = intensity;
  }
  update(t, amount = 1) {
    const s = this.sys;
    this.parts.forEach((q, i) => {
      const life = (t * q.sp + q.ph) % 1;
      const tw = Math.sin(life * Math.PI);
      const k = Math.pow(tw, 3) * amount;
      s.pos[i * 3] = this.center[0] + q.p[0] + q.dr[0] * life;
      s.pos[i * 3 + 1] = this.center[1] + q.p[1] + q.dr[1] * life;
      s.pos[i * 3 + 2] = this.center[2] + q.p[2] + q.dr[2] * life;
      s.size[i] = q.sz * (0.4 + 0.6 * tw) * (amount > 0 ? 1 : 0);
      s.alpha[i] = k;
      s.col[i * 3] = q.c[0] * this.intensity; s.col[i * 3 + 1] = q.c[1] * this.intensity; s.col[i * 3 + 2] = q.c[2] * this.intensity;
      s.rot[i] = q.rot + life * 0.6;
    });
    s.commit();
  }
}

// Brasas que suben
export class Embers {
  constructor({ n = 120, seed = 3, box = [[-60, 0, -60], [60, 10, 60]], rise = 30, size = [1.5, 4], color = [1, 0.55, 0.15], intensity = 3 } = {}) {
    this.sys = new PointSystem(n, { texture: dotTex() });
    this.obj = this.sys.points;
    const rng = mulberry32(seed);
    this.parts = [];
    for (let i = 0; i < n; i++) this.parts.push({ x: box[0][0] + rng() * (box[1][0] - box[0][0]), y: box[0][1] + rng() * (box[1][1] - box[0][1]), z: box[0][2] + rng() * (box[1][2] - box[0][2]), ph: rng(), sp: 0.25 + rng() * 0.5, sz: size[0] + rng() * (size[1] - size[0]), wob: rng() * 6 });
    this.rise = rise; this.color = color; this.intensity = intensity;
  }
  update(t, amount = 1) {
    const s = this.sys;
    this.parts.forEach((q, i) => {
      const life = (t * q.sp + q.ph) % 1;
      s.pos[i * 3] = q.x + Math.sin(t * 1.3 + q.wob) * 3;
      s.pos[i * 3 + 1] = q.y + life * this.rise * 3;
      s.pos[i * 3 + 2] = q.z + Math.cos(t * 1.1 + q.wob) * 3;
      s.size[i] = q.sz;
      const fl = 0.6 + 0.4 * Math.sin(t * 20 + q.wob * 7);
      s.alpha[i] = Math.sin(life * Math.PI) * fl * amount;
      s.col[i * 3] = this.color[0] * this.intensity; s.col[i * 3 + 1] = this.color[1] * this.intensity; s.col[i * 3 + 2] = this.color[2] * this.intensity;
      s.rot[i] = 0;
    });
    s.commit();
  }
}

// ----- Escombros de cubos con física balística (determinista) -----
export class CubeBurst {
  constructor({ n = 60, seed = 7, origin = [0, 0, 0], t0 = 0, speed = [20, 60], up = 30, spread = [1, 0.6, 1], size = [0.8, 2.2], colors = [[0.05, 0.05, 0.06]], gravity = -160, life = 1.6, dir = [0, 0, 1], dirBias = 0.6, floor = -1e9, emissive = 0 } = {}) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.0 });
    if (emissive) { mat.emissive = new THREE.Color(1, 1, 1); mat.emissiveIntensity = emissive; }
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    const rng = mulberry32(seed);
    this.parts = [];
    const dn = new THREE.Vector3(...dir).normalize();
    for (let i = 0; i < n; i++) {
      const r = new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).normalize();
      const v = r.multiplyScalar(1 - dirBias).add(dn.clone().multiplyScalar(dirBias)).normalize().multiplyScalar(speed[0] + rng() * (speed[1] - speed[0]));
      v.x *= spread[0]; v.y = v.y * spread[1] + up * (0.5 + rng()); v.z *= spread[2];
      const c = colors[Math.floor(rng() * colors.length)];
      this.mesh.setColorAt(i, new THREE.Color(c[0], c[1], c[2]));
      this.parts.push({ v, o: new THREE.Vector3(origin[0] + (rng() - 0.5) * 4, origin[1] + (rng() - 0.5) * 6, origin[2] + (rng() - 0.5) * 2), w: new THREE.Vector3(rng() * 20 - 10, rng() * 20 - 10, rng() * 20 - 10), s: size[0] + rng() * (size[1] - size[0]), delay: rng() * 0.06, life: life * (0.7 + rng() * 0.6) });
    }
    this.t0 = t0; this.g = gravity; this.floor = floor;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  update(t) {
    this.parts.forEach((q, i) => {
      const dt = t - this.t0 - q.delay;
      let sc = q.s;
      if (dt < 0) sc = 0;
      const d = Math.max(0, dt);
      this._p.set(q.o.x + q.v.x * d, q.o.y + q.v.y * d + 0.5 * this.g * d * d, q.o.z + q.v.z * d);
      if (this._p.y < this.floor) this._p.y = this.floor + q.s / 2;
      this._e.set(q.w.x * d, q.w.y * d, q.w.z * d);
      this._q.setFromEuler(this._e);
      sc *= 1 - smoothstep(q.life * 0.7, q.life, d);
      this._s.set(sc, sc, sc);
      this._m.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ----- Lágrimas estilo anime (chorros de píxeles azules ligados a la cabeza) -----
export class Tears {
  constructor({ n = 70, seed = 11, eyes = [[-1.5, 4.8, 4.2], [2.5, 4.8, 4.2]], speed = 28, spread = 0.3, gravity = -90, life = 0.55, size = 0.9 } = {}) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0x8fd0ff, roughness: 0.1, metalness: 0.0, emissive: new THREE.Color(0x2a7fd0), emissiveIntensity: 0.9, transparent: true, opacity: 0.92 });
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    const rng = mulberry32(seed);
    this.parts = [];
    for (let i = 0; i < n; i++) {
      const e = i % eyes.length;
      const side = eyes[e][0] < 0.5 ? -1 : 1;
      this.parts.push({ e, side, ph: rng(), sp: 1 / life * (0.8 + rng() * 0.4), vx: side * (6 + rng() * 10) * spread * 3, vz: speed * (0.6 + rng() * 0.5), s: size * (0.6 + rng() * 0.7) });
    }
    this.eyes = eyes; this.g = gravity; this.life = life;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  update(t, amount = 1) {
    this.parts.forEach((q, i) => {
      const life = (t * q.sp + q.ph) % 1;
      const d = life * this.life;
      const e = this.eyes[q.e];
      this._p.set(e[0] + q.vx * d, e[1] + 6 * d + 0.5 * this.g * d * d, e[2] + q.vz * d);
      const sc = q.s * (amount > 0.01 ? 1 : 0) * (1 - life * 0.5);
      this._s.set(sc, sc, sc);
      this._m.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = amount > 0.01;
  }
}

// ----- Rayos de luz radiales (estallido) -----
export function makeRayBurst({ rays = 28, inner = 2, outer = 120, color = [1, 0.85, 0.45], intensity = 2.5, seed = 5 } = {}) {
  const rng = mulberry32(seed);
  const pos = [], col = [], idx = [];
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + rng() * 0.15;
    const w = 0.025 + rng() * 0.05;
    const len = outer * (0.55 + rng() * 0.45);
    const b = pos.length / 3;
    pos.push(Math.cos(a) * inner, Math.sin(a) * inner, 0, Math.cos(a - w) * len, Math.sin(a - w) * len, 0, Math.cos(a + w) * len, Math.sin(a + w) * len, 0);
    const k = 0.5 + rng() * 0.5;
    col.push(k, k, k, 0, 0, 0, 0, 0, 0);
    idx.push(b, b + 1, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(color[0] * intensity, color[1] * intensity, color[2] * intensity), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 4;
  return mesh;
}

// ----- Aura / halo (sprite aditivo) -----
export function makeGlowSprite(color = [1, 0.8, 0.4], size = 40, intensity = 1.5) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(color[0] * intensity, color[1] * intensity, color[2] * intensity) }));
  s.scale.set(size, size, 1);
  return s;
}

// Polvo/partículas suaves flotando (atmósfera)
export class Dust {
  constructor({ n = 80, seed = 21, box = [[-80, 0, -60], [80, 60, 40]], size = [0.6, 1.6], color = [1, 0.95, 0.85], intensity = 0.8, speed = 2 } = {}) {
    this.sys = new PointSystem(n, { texture: dotTex() });
    this.obj = this.sys.points;
    const rng = mulberry32(seed);
    this.parts = [];
    for (let i = 0; i < n; i++) this.parts.push({ x: box[0][0] + rng() * (box[1][0] - box[0][0]), y: box[0][1] + rng() * (box[1][1] - box[0][1]), z: box[0][2] + rng() * (box[1][2] - box[0][2]), ph: rng() * 10, sz: size[0] + rng() * (size[1] - size[0]) });
    this.color = color; this.intensity = intensity; this.speed = speed;
  }
  update(t, amount = 1) {
    const s = this.sys;
    this.parts.forEach((q, i) => {
      s.pos[i * 3] = q.x + Math.sin(t * 0.3 * this.speed + q.ph) * 4;
      s.pos[i * 3 + 1] = q.y + Math.sin(t * 0.21 * this.speed + q.ph * 2) * 3;
      s.pos[i * 3 + 2] = q.z + Math.cos(t * 0.25 * this.speed + q.ph) * 4;
      s.size[i] = q.sz; s.alpha[i] = (0.5 + 0.5 * Math.sin(t * 1.7 + q.ph * 3)) * amount;
      s.col[i * 3] = this.color[0] * this.intensity; s.col[i * 3 + 1] = this.color[1] * this.intensity; s.col[i * 3 + 2] = this.color[2] * this.intensity;
      s.rot[i] = 0;
    });
    s.commit();
  }
}
