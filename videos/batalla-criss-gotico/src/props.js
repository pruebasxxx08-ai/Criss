// Utilería: corona, sombrero de paja, colas de la chaqueta, chaqueta voladora, cuadros con juegos,
// sello "COPIA", boca para lip-sync, aura de llamas, conos de luz volumétricos y textos 3D.
import * as THREE from 'three';
import { mulberry32 } from './util.js';

export function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function canvasTex(c, { nearest = false, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  else { t.anisotropy = 4; }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function std(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o }); }
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}

// ---------------------------------------------------------------- corona dorada
export function makeCrown(env) {
  const g = new THREE.Group();
  const gold = std(0xf0b93a, { metalness: 0.95, roughness: 0.28, envMap: env, envMapIntensity: 1.0, emissive: new THREE.Color(0x5a3a00), emissiveIntensity: 0.2 });
  const goldD = std(0xc8851c, { metalness: 0.95, roughness: 0.35, envMap: env, envMapIntensity: 1.3 });
  const R = 4.9, H = 2.4;
  g.add(box(2 * R + 0.8, H, 0.8, gold, 0, H / 2, R));
  g.add(box(2 * R + 0.8, H, 0.8, gold, 0, H / 2, -R));
  g.add(box(0.8, H, 2 * R, gold, R, H / 2, 0));
  g.add(box(0.8, H, 2 * R, gold, -R, H / 2, 0));
  // banda inferior más oscura
  g.add(box(2 * R + 1.0, 0.6, 2 * R + 1.0, goldD, 0, 0.3, 0));
  // picos (3 por lado + esquinas)
  const spikes = [];
  for (const s of [-1, 1]) {
    for (const k of [-1, 0, 1]) {
      const h = k === 0 ? 3.4 : 2.3;
      spikes.push([k * (R - 0.4), h, s * R, 'z']);
      spikes.push([s * R, h, k * (R - 0.4), 'x']);
    }
  }
  for (const [x, h, z] of spikes) {
    g.add(box(0.8, h, 0.8, gold, x, H + h / 2, z));
    g.add(box(1.2, 1.2, 1.2, gold, x, H + h + 0.3, z));
  }
  // gemas brillantes
  const gemR = new THREE.MeshStandardMaterial({ color: 0xff2a4a, emissive: 0xff1030, emissiveIntensity: 2.2, roughness: 0.2 });
  const gemB = new THREE.MeshStandardMaterial({ color: 0x3aa0ff, emissive: 0x1a70ff, emissiveIntensity: 2.2, roughness: 0.2 });
  const gemP = new THREE.MeshStandardMaterial({ color: 0xb050ff, emissive: 0x9030ff, emissiveIntensity: 2.2, roughness: 0.2 });
  g.add(box(1.4, 1.2, 0.6, gemR, 0, 1.3, R + 0.5));
  g.add(box(1.0, 1.0, 0.6, gemB, -3, 1.3, R + 0.5));
  g.add(box(1.0, 1.0, 0.6, gemB, 3, 1.3, R + 0.5));
  g.add(box(0.6, 1.0, 1.0, gemP, R + 0.5, 1.3, 0));
  g.add(box(0.6, 1.0, 1.0, gemP, -R - 0.5, 1.3, 0));
  g.add(box(1.4, 1.2, 0.6, gemR, 0, 1.3, -R - 0.5));
  g.userData.gold = gold;
  return g;
}

// ---------------------------------------------------------------- sombrero de paja (Luffy)
export function makeStrawHat() {
  const c = makeCanvas(16, 16), x = c.getContext('2d');
  const rng = mulberry32(5);
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
    const v = 0.85 + rng() * 0.25 - ((i + j) % 3 === 0 ? 0.12 : 0);
    x.fillStyle = `rgb(${Math.min(255, 236 * v)},${Math.min(255, 196 * v)},${Math.min(255, 92 * v)})`; x.fillRect(i, j, 1, 1);
  }
  const straw = new THREE.MeshStandardMaterial({ map: canvasTex(c, { nearest: true }), roughness: 0.85 });
  const band = std(0xc4202a, { roughness: 0.7 });
  const g = new THREE.Group();
  g.add(box(17, 0.7, 17, straw, 0, 0, 0));
  g.add(box(10, 4.2, 10, straw, 0, 2.4, 0));
  g.add(box(10.3, 1.3, 10.3, band, 0, 1.0, 0));
  return g;
}

// ---------------------------------------------------------------- boca (lip-sync)
export function addMouth(ch) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 0.3), new THREE.MeshStandardMaterial({ color: 0x2a0608, roughness: 0.9 }));
  m.position.set(0, 1.7, 4.08);
  m.visible = false;
  ch.bones.head.add(m);
  ch.mouth = m;
  ch.setMouth = (o) => {
    if (o < 0.08) { m.visible = false; return; }
    m.visible = true;
    const h = 0.35 + o * 1.55;
    m.scale.set(0.85 + o * 0.25, h, 1);
    m.position.y = 2.05 - h / 2;
  };
  return m;
}

// ---------------------------------------------------------------- colas de la chaqueta de Kaiser
export function addCoatTails(ch) {
  const red = std(0xa8202c, { roughness: 0.55 });
  const gold = std(0xe0ad3a, { metalness: 0.9, roughness: 0.35 });
  const blk = std(0x15131a, { roughness: 0.6 });
  const parts = [];
  const back = new THREE.Group();
  back.add(box(9.2, 9, 0.8, red, 0, -4.5, -2.7));
  back.add(box(9.4, 0.8, 1.0, gold, 0, -9.0, -2.7));
  back.add(box(1.0, 9, 1.0, blk, 0, -4.5, -2.8));
  ch.bones.hips.add(back); parts.push(back);
  for (const [bone, s] of [['legRU', -1], ['legLU', 1]]) {
    const f = new THREE.Group();
    f.add(box(2.6, 8, 0.7, red, s * 1.0, -4.0, 2.6));
    f.add(box(2.8, 0.8, 0.9, gold, s * 1.0, -8.0, 2.6));
    f.add(box(0.6, 8, 0.8, gold, -s * 0.5, -4.0, 2.65));
    ch.bones[bone].add(f); parts.push(f);
  }
  ch.coatTails = parts;
  return parts;
}

// ---------------------------------------------------------------- chaqueta voladora (prop)
export function makeFlyingJacket() {
  const red = std(0xa8202c, { roughness: 0.55, side: THREE.DoubleSide });
  const red2 = std(0xc23a2c, { roughness: 0.55 });
  const gold = std(0xe0ad3a, { metalness: 0.9, roughness: 0.35 });
  const blk = std(0x15131a, { roughness: 0.6 });
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  body.add(box(9, 11, 1.2, red, 0, -5.5, 0));
  body.add(box(9.4, 1.6, 1.6, blk, 0, 0, 0));
  body.add(box(9.6, 0.5, 1.8, gold, 0, 0.9, 0));
  body.add(box(0.7, 11, 1.4, gold, -1.2, -5.5, 0.1));
  body.add(box(0.7, 11, 1.4, gold, 1.2, -5.5, 0.1));
  body.add(box(9.2, 6, 0.9, red2, 0, -13.5, -0.1));
  const sl = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * 5.2, -0.6, 0);
    p.add(box(3.6, 10, 3.4, red, 0, -5, 0));
    p.add(box(3.8, 0.9, 3.6, gold, 0, -8.5, 0));
    p.add(box(3.8, 2.4, 3.6, blk, 0, -0.6, 0));
    body.add(p); sl.push(p);
  }
  g.userData.sleeves = sl; g.userData.body = body;
  return g;
}

// ---------------------------------------------------------------- cuadro con la imagen de un juego
// La imagen conserva su proporción: 'size' es la altura del cuadro y el ancho sale de la imagen.
function fitCanvas(img, maxSide = 512) {
  const a = img.width / img.height;
  const w = a >= 1 ? maxSide : Math.round(maxSide * a), h = a >= 1 ? Math.round(maxSide / a) : maxSide;
  const c = makeCanvas(w, h), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, w, h);
  return c;
}
function cloneC(c) { const o = makeCanvas(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); return o; }
export function makeGameFrame(img, { size = 13, label = null, env = null } = {}) {
  const g = new THREE.Group();
  const c = fitCanvas(img, 512);
  const ctx = c.getContext('2d');
  const CW = c.width, CH = c.height;
  if (label) { // cinta con el nombre abajo
    const bh = Math.round(CH * 0.17);
    ctx.fillStyle = 'rgba(0,0,0,0.66)'; ctx.fillRect(0, CH - bh, CW, bh);
    ctx.font = `${Math.round(bh * 0.72)}px Bangers`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.round(bh * 0.12); ctx.strokeStyle = '#000'; ctx.lineJoin = 'round'; ctx.strokeText(label, CW / 2, CH - bh / 2 + 2);
    ctx.fillStyle = '#ffd23a'; ctx.fillText(label, CW / 2, CH - bh / 2 + 2);
  }
  const tex = canvasTex(c);
  const picMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(0.92, 0.92, 0.92) });
  const Hd = size, Wd = size * CW / CH;
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Hd), picMat);
  pic.position.z = 0.46;
  g.add(pic);
  const goldM = std(0xe7b443, { metalness: 0.92, roughness: 0.3, envMap: env, envMapIntensity: 1.4 });
  const dark = std(0x20140a, { roughness: 0.7 });
  const b = 1.0;
  g.add(box(Wd + 2 * b, Hd + 2 * b, 0.6, dark, 0, 0, 0));
  g.add(box(Wd + 2 * b, b, 1.2, goldM, 0, Hd / 2 + b / 2, 0.2));
  g.add(box(Wd + 2 * b, b, 1.2, goldM, 0, -Hd / 2 - b / 2, 0.2));
  g.add(box(b, Hd, 1.2, goldM, Wd / 2 + b / 2, 0, 0.2));
  g.add(box(b, Hd, 1.2, goldM, -Wd / 2 - b / 2, 0, 0.2));
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(b * 1.6, b * 1.6, 1.5, goldM, x * (Wd / 2 + b / 2), y * (Hd / 2 + b / 2), 0.3));
  g.userData = { pic, picMat, tex, canvas: c, baseCanvas: cloneC(c), w: Wd, h: Hd };
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}

// Efecto glitch sobre la imagen del cuadro (pinta bloques desplazados en el canvas)
export function glitchFrame(frame, amount, t) {
  const U = frame.userData, c = U.canvas, x = c.getContext('2d');
  const CW = c.width, CH = c.height;
  const key = amount > 0 ? Math.floor(t * 20) * 10 + Math.round(amount * 9) : -1;
  if (U._gk === key) return; U._gk = key;
  x.drawImage(U.baseCanvas, 0, 0);
  if (amount <= 0) { U.tex.needsUpdate = true; return; }
  const rng = mulberry32(Math.floor(t * 20) * 7 + 3);
  const n = Math.floor(4 + amount * 14);
  for (let i = 0; i < n; i++) {
    const y = Math.floor(rng() * CH), h = 8 + Math.floor(rng() * 50), dx = Math.floor((rng() - 0.5) * 160 * amount);
    x.drawImage(U.baseCanvas, 0, y, CW, h, dx, y, CW, h);
    if (rng() < 0.35) { x.fillStyle = ['rgba(255,0,80,0.45)', 'rgba(0,255,120,0.4)', 'rgba(0,160,255,0.45)'][i % 3]; x.fillRect(0, y, CW, h * 0.4); }
  }
  if (amount > 0.6) {
    x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(CW * 0.08, CH * 0.39, CW * 0.84, CH * 0.22);
    x.font = `${Math.round(CW * 0.09)}px Pixel`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = rng() < 0.5 ? '#ff3355' : '#33ff88'; x.fillText('ERROR', CW / 2 + (rng() - 0.5) * 12, CH * 0.5);
  }
  U.tex.needsUpdate = true;
}

// Sello rojo "COPIA BARATA"
export function makeStamp(w = 15) {
  const c = makeCanvas(512, 256), x = c.getContext('2d');
  x.translate(256, 128); x.rotate(-0.18);
  x.strokeStyle = '#ff1f3a'; x.lineWidth = 18; x.strokeRect(-232, -90, 464, 180);
  x.lineWidth = 6; x.strokeRect(-210, -70, 420, 140);
  x.font = '86px Bangers'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ff1f3a';
  x.fillText('COPIA BARATA', 0, 6);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), new THREE.MeshBasicMaterial({ map: canvasTex(c), transparent: true, toneMapped: false, depthWrite: false, color: new THREE.Color(1.5, 1.5, 1.5) }));
  m.renderOrder = 6;
  return m;
}

// Texto como sprite (para "+1", "Zzz", "HD", "BUG"...)
export function textSprite(text, { font = 'Bangers', px = 120, color = '#ffd23a', stroke = '#000', size = 6, glow = 1.0 } = {}) {
  const c = makeCanvas(512, 256), x = c.getContext('2d');
  x.font = `${px}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = Math.max(6, px / 8); x.strokeStyle = stroke; x.lineJoin = 'round'; x.strokeText(text, 256, 132);
  x.fillStyle = color; x.fillText(text, 256, 132);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(c), transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(glow, glow, glow) }));
  s.scale.set(size * 2, size, 1);
  s.renderOrder = 7;
  return s;
}

// ---------------------------------------------------------------- cono de luz volumétrico
const coneVS = /* glsl */`
  varying vec3 vN; varying vec3 vW; varying float vH;
  uniform float uH;
  void main(){
    vH = (position.y / uH) + 0.5;            // 0 en la base, 1 en el vértice
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const coneFS = /* glsl */`
  varying vec3 vN; varying vec3 vW; varying float vH;
  uniform vec3 uColor; uniform float uInt; uniform float uTime;
  float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
  float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    float a=mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y);
    float b=mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y);
    return mix(a,b,f.z); }
  void main(){
    vec3 V = normalize(cameraPosition - vW);
    float facing = abs(dot(normalize(vN), V));
    float edge = pow(facing, 1.6);
    float along = 0.28 + 0.72 * pow(vH, 1.4);
    float base = smoothstep(0.0, 0.10, vH);
    float haze = 0.65 + 0.55 * n3(vW * 0.06 + vec3(0.0, -uTime * 0.6, uTime * 0.25));
    float a = uInt * edge * along * base * haze;
    gl_FragColor = vec4(uColor * a, a);
  }`;
export function makeLightCone({ height = 120, radius = 22, color = 0xfff0dc } = {}) {
  const geo = new THREE.ConeGeometry(radius, height, 48, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uInt: { value: 0 }, uTime: { value: 0 }, uH: { value: height } },
    vertexShader: coneVS, fragmentShader: coneFS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 3;
  m.frustumCulled = false;
  return m;
}

// Mancha de luz en el suelo
let _pool = null;
function poolTex() {
  if (_pool) return _pool;
  const c = makeCanvas(256, 256), x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,0.55)'); g.addColorStop(0.85, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return (_pool = canvasTex(c));
}
export function makeFloorPool(radius = 20, color = 0xfff0dc) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.MeshBasicMaterial({ map: poolTex(), color: new THREE.Color(color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.06; m.renderOrder = 2;
  return m;
}

// ---------------------------------------------------------------- aura de llamas moradas
const flameFS = /* glsl */`
  varying vec2 vUv; uniform float uTime; uniform float uInt; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=0.5; } return s; }
  void main(){
    vec2 uv = vUv;
    float x = (uv.x - 0.5) * 2.0;
    float y = uv.y;
    float q = fbm(vec2(x * 2.2, y * 2.6 - uTime * 1.9));
    float r = fbm(vec2(x * 4.0 + q * 1.6, y * 3.5 - uTime * 3.1));
    // silueta: ancha abajo, puntas arriba
    float w = mix(0.95, 0.35, pow(y, 0.9));
    float body = 1.0 - smoothstep(w * 0.55, w, abs(x) + (r - 0.5) * 0.55);
    float fade = (1.0 - smoothstep(0.55, 1.0, y + (q - 0.5) * 0.5)) * smoothstep(0.0, 0.08, y);
    float f = clamp(body * fade * (0.55 + r * 0.9), 0.0, 1.0);
    // hueco interior para que se vea el personaje y la llama lo rodee
    float inner = smoothstep(0.18, 0.42, abs(x) + 0.12 * (1.0 - y)) * 0.85 + 0.15;
    f *= inner;
    vec3 col = mix(uC1, uC2, smoothstep(0.15, 0.6, f));
    col = mix(col, uC3, smoothstep(0.7, 1.0, f));
    float a = f * uInt;
    gl_FragColor = vec4(col * a * 2.2, a);
  }`;
export function makeFlameAura({ w = 46, h = 62 } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uInt: { value: 0 }, uC1: { value: new THREE.Color(0x3a0a8a) }, uC2: { value: new THREE.Color(0x9a3cff) }, uC3: { value: new THREE.Color(0xf0c8ff) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: flameFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.renderOrder = 4;
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------- bichitos (bugs) de píxeles
export class PixelBugs {
  constructor(n = 26, seed = 9) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: new THREE.Color(0x1aff6a), emissiveIntensity: 0.9, roughness: 0.4 });
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    const rng = mulberry32(seed);
    this.parts = [];
    for (let i = 0; i < n; i++) this.parts.push({ a: rng() * 6.28, r: 2 + rng() * 9, sp: 0.6 + rng() * 1.2, ph: rng() * 6.28, s: 0.7 + rng() * 0.7, dy: rng() * 14 - 4, delay: rng() * 0.8 });
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  update(t, center, amount) {
    this.parts.forEach((q, i) => {
      const k = Math.max(0, Math.min(1, (amount * 1.3 - q.delay * 0.4)));
      const a = q.a + t * q.sp * 2.0;
      this._p.set(center.x + Math.cos(a) * q.r * k, center.y + q.dy * k + Math.sin(t * 9 + q.ph) * 0.3, center.z + Math.sin(a) * q.r * 0.5 * k + 1.5);
      this._e.set(0, -a, 0); this._q.setFromEuler(this._e);
      const s = q.s * (k > 0.02 ? 1 : 0);
      this._s.set(s * 1.4, s * 0.7, s);
      this._m.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = amount > 0.01;
  }
}

// ---------------------------------------------------------------- monedas que saltan (farmeo)
export class CoinFountain {
  constructor(n = 40, seed = 3, env = null) {
    const geo = new THREE.CylinderGeometry(1, 1, 0.35, 12);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.9, roughness: 0.3, envMap: env, envMapIntensity: 1.6, emissive: new THREE.Color(0x6a4000), emissiveIntensity: 0.6 });
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    const rng = mulberry32(seed);
    this.parts = [];
    for (let i = 0; i < n; i++) this.parts.push({ vx: (rng() - 0.5) * 22, vy: 26 + rng() * 22, vz: (rng() - 0.2) * 14, delay: rng() * 1.6, spin: 6 + rng() * 10, s: 0.8 + rng() * 0.5 });
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  update(t, t0, origin, floorY = 0.4) {
    this.parts.forEach((q, i) => {
      let d = t - t0 - q.delay;
      // fuente continua: cada moneda se repite cada 1.6 s
      if (d > 0) d = d % 1.6;
      const on = t - t0 - q.delay > 0;
      let y = origin.y + q.vy * d - 0.5 * 60 * d * d;
      if (y < floorY) y = floorY;
      this._p.set(origin.x + q.vx * d, y, origin.z + q.vz * d);
      this._e.set(0, q.spin * d, 0); this._q.setFromEuler(this._e);
      const s = on ? q.s : 0;
      this._s.set(s, s, s);
      this._m.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = t > t0;
  }
}
