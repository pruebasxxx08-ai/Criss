// Escenarios, iluminación, NPCs y utilería.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VoxelWorld, makeSky, extrudeSprite, makeSunDisc } from './world.js';
import { Character, cloneCanvas } from './rig.js';
import { kingSkin, demonSkin, knightSkin, goldArmorSkin, axeSprite, makeCanvas, PixelImage } from './textures.js';
import { mulberry32, DEG } from './util.js';

export const BLK = 16;

// ---------- Iluminación ----------
export function addLights(scene, cfg) {
  const L = {};
  if (cfg.hemi) { L.hemi = new THREE.HemisphereLight(cfg.hemi[0], cfg.hemi[1], cfg.hemi[2]); scene.add(L.hemi); }
  if (cfg.ambient) { L.amb = new THREE.AmbientLight(cfg.ambient[0], cfg.ambient[1]); scene.add(L.amb); }
  if (cfg.key) {
    const k = cfg.key;
    const d = new THREE.DirectionalLight(k.color, k.int);
    d.position.set(...k.pos);
    d.target.position.set(...(k.target || [0, 16, 0]));
    scene.add(d.target);
    if (k.shadow !== false) {
      d.castShadow = true;
      const s = k.shadowSize || 2048;
      d.shadow.mapSize.set(s, s);
      const b = k.box || 60;
      Object.assign(d.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: 1, far: k.far || 600 });
      d.shadow.bias = k.bias ?? -0.0004; d.shadow.normalBias = k.normalBias ?? 0.4;
      d.shadow.radius = k.radius ?? 2.5;
    }
    scene.add(d); L.key = d;
  }
  L.rims = [];
  for (const r of cfg.rims || []) {
    const d = new THREE.DirectionalLight(r.color, r.int);
    d.position.set(...r.pos); d.target.position.set(...(r.target || [0, 16, 0])); scene.add(d.target);
    scene.add(d); L.rims.push(d);
  }
  L.points = [];
  for (const p of cfg.points || []) {
    const pl = new THREE.PointLight(p.color, p.int, p.dist || 0, p.decay ?? 2);
    pl.position.set(...p.pos); scene.add(pl); L.points.push(pl);
  }
  L.spots = [];
  for (const p of cfg.spots || []) {
    const sl = new THREE.SpotLight(p.color, p.int, p.dist || 0, p.angle || 0.5, p.penumbra ?? 0.6, p.decay ?? 1.5);
    sl.position.set(...p.pos); sl.target.position.set(...(p.target || [0, 16, 0])); scene.add(sl.target);
    if (p.shadow) { sl.castShadow = true; sl.shadow.mapSize.set(1024, 1024); sl.shadow.bias = -0.0005; sl.shadow.normalBias = 0.4; }
    scene.add(sl); L.spots.push(sl);
  }
  return L;
}

let _env = null;
export function envMap(renderer) {
  if (_env) return _env;
  const pm = new THREE.PMREMGenerator(renderer);
  _env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  return _env;
}

// Mapa de entorno cálido y dorado para reflejos en la armadura
let _envWarm = null;
export function envMapWarm(renderer) {
  if (_envWarm) return _envWarm;
  const s = new THREE.Scene();
  const geo = new THREE.SphereGeometry(100, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; void main(){ vec3 d = normalize(vP);
      vec3 top = vec3(1.4,1.1,0.7), hor = vec3(1.0,0.62,0.3), bot = vec3(0.12,0.08,0.06);
      vec3 c = d.y > 0.0 ? mix(hor, top, pow(d.y,0.6)) : mix(hor, bot, pow(-d.y,0.4));
      float spot = pow(max(dot(d, normalize(vec3(0.5,0.6,0.6))),0.0), 40.0)*14.0;
      float spot2 = pow(max(dot(d, normalize(vec3(-0.7,0.3,-0.4))),0.0), 18.0)*4.0;
      gl_FragColor = vec4(c + vec3(1.0,0.9,0.7)*spot + vec3(0.6,0.8,1.2)*spot2, 1.0); }`,
  });
  s.add(new THREE.Mesh(geo, mat));
  const pm = new THREE.PMREMGenerator(renderer);
  _envWarm = pm.fromScene(s, 0.02).texture;
  return _envWarm;
}

// Entorno suave para metales dorados (sin los paneles de luz extremos de RoomEnvironment)
let _envGold = null;
export function envGold(renderer) {
  if (_envGold) return _envGold;
  const s = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; void main(){ vec3 d = normalize(vP);
      vec3 top = vec3(0.72,0.68,0.62), hor = vec3(0.42,0.35,0.27), bot = vec3(0.05,0.045,0.04);
      vec3 c = d.y > 0.0 ? mix(hor, top, pow(d.y,0.7)) : mix(hor, bot, pow(-d.y,0.35));
      float spot = pow(max(dot(d, normalize(vec3(0.45,0.75,0.5))),0.0), 24.0)*1.6;
      float spot2 = pow(max(dot(d, normalize(vec3(-0.7,0.35,-0.45))),0.0), 10.0)*0.7;
      float band = smoothstep(0.08, 0.0, abs(d.y-0.12))*0.22;
      gl_FragColor = vec4(c + vec3(1.0,0.92,0.78)*spot + vec3(0.7,0.8,1.0)*spot2 + vec3(1.0,0.85,0.6)*band, 1.0); }`,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), mat));
  const pm = new THREE.PMREMGenerator(renderer);
  _envGold = pm.fromScene(s, 0.02).texture;
  return _envGold;
}

// ---------- Personajes ----------
let _heroCount = 0;
export function makeHero(A) {
  const skin = cloneCanvas(A.heroSkin);
  const em = makeCanvas(64, 64);
  const ctx = em.getContext('2d'); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 64, 64);
  const ch = new Character({ skinCanvas: skin, slim: true, name: 'hero' + (++_heroCount), emissiveCanvas: em, roughness: 0.9 });
  ch.emCanvas = em;
  return ch;
}
export function addGoldArmor(ch, A, opts = {}) {
  const ar = goldArmorSkin(11, true);
  ch.addArmor(ar.canvas, { emissiveCanvas: ar.emissive, envMapIntensity: opts.envMapIntensity ?? 1.0 });
  const genv = A.renderer ? envGold(A.renderer) : null;
  if (genv) ch.armorMat.envMap = genv;
  ch.armorMat.color.setRGB(0.82, 0.76, 0.66);
  // hombreras grandes
  const gold = new THREE.MeshStandardMaterial({ color: 0xd4a43a, metalness: 0.9, roughness: 0.68, envMapIntensity: opts.envMapIntensity ?? 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0xa8701a, metalness: 0.9, roughness: 0.72, envMapIntensity: opts.envMapIntensity ?? 0.9 });
  ch.pauldrons = [];
  for (const [bone, side] of [['armRU', -1], ['armLU', 1]]) {
    const g = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 5.4), gold); p1.position.set(side * 0.5, 1.2, 0);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.2, 4.9), dark); p2.position.set(side * 0.8, -0.5, 0);
    const p3 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 1.0), gold); p3.position.set(side * 1.4, 2.9, 0);
    for (const m of [p1, p2, p3]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
    ch.bones[bone].add(g);
    ch.pauldrons.push(g);
  }
  ch.armorExtras = [gold, dark];
  if (genv) { gold.envMap = genv; dark.envMap = genv; gold.envMapIntensity = dark.envMapIntensity = opts.envMapIntensity ?? 1.0; }
  return ch;
}

function npc(skinCanvas, name, slim = false, overlay = false, em = null) {
  return new Character({ skinCanvas, slim, name, overlay, emissiveCanvas: em, roughness: 0.8 });
}

export function makeKing() {
  const ch = npc(kingSkin(), 'king');
  // corona
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.95, roughness: 0.25 });
  const gem = new THREE.MeshStandardMaterial({ color: 0xd01828, metalness: 0.2, roughness: 0.15, emissive: 0x500008 });
  const crown = new THREE.Group();
  const band = [[0, 0, 4.6, 9.6, 2, 0.8], [0, 0, -4.6, 9.6, 2, 0.8], [4.6, 0, 0, 0.8, 2, 9.6], [-4.6, 0, 0, 0.8, 2, 9.6]];
  for (const b of band) { const m = new THREE.Mesh(new THREE.BoxGeometry(b[3], b[4], b[5]), gold); m.position.set(b[0], b[1] + 1, b[2]); crown.add(m); }
  const spikes = [[-3.4, 4.6], [0, 4.6], [3.4, 4.6], [-3.4, -4.6], [0, -4.6], [3.4, -4.6], [4.6, 0], [-4.6, 0]];
  for (const [x, z] of spikes) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 1.2), gold); m.position.set(x, 3, z); crown.add(m); }
  for (const [x, z] of [[0, 5.1], [0, -5.1], [5.1, 0], [-5.1, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 0.6), gem); m.position.set(x, 1.1, z); if (Math.abs(x) > 1) m.rotation.y = Math.PI / 2; crown.add(m); }
  crown.traverse(o => { if (o.isMesh) o.castShadow = true; });
  crown.position.set(0, 0.2, 0);
  ch.sockets.headTop.add(crown);
  // capa
  const capeC = makeCanvas(16, 32); const cx = capeC.getContext('2d');
  const rng = mulberry32(4);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) {
    const v = 0.8 + rng() * 0.2; let r = 150 * v, g = 22 * v, b = 38 * v;
    if (y < 3) { r = g = b = (x + y) % 3 === 0 ? 40 : 235; }
    if (x === 0 || x === 15) { r = 220; g = 170; b = 50; }
    cx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`; cx.fillRect(x, y, 1, 1);
  }
  const ct = new THREE.CanvasTexture(capeC); ct.magFilter = THREE.NearestFilter; ct.minFilter = THREE.NearestFilter; ct.colorSpace = THREE.SRGBColorSpace;
  const cape = new THREE.Mesh(new THREE.BoxGeometry(12, 22, 0.8), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.9 }));
  cape.geometry.translate(0, -11, 0);
  const capePivot = new THREE.Group(); capePivot.position.set(0, 5.5, -2.6); capePivot.add(cape);
  cape.castShadow = true;
  ch.bones.spine.add(capePivot);
  ch.cape = capePivot;
  return ch;
}

export function makeDemon() {
  const em = makeCanvas(64, 64); const e = em.getContext('2d'); e.fillStyle = '#000'; e.fillRect(0, 0, 64, 64);
  e.fillStyle = '#ffdd55'; for (const x of [9, 10, 13, 14]) e.fillRect(x, 11, 1, 1);
  const ch = npc(demonSkin(), 'demon', false, false, em);
  ch.setEmissive(0xffffff, 3.0);
  const horn = new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.5 });
  const hornDark = new THREE.MeshStandardMaterial({ color: 0x2a1a1a, roughness: 0.6 });
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    const segs = [[0, 0, 0, 2.2, 2.4, 2.2], [s * 1.2, 2.0, 0.2, 1.9, 2.2, 1.9], [s * 2.6, 3.6, 0.6, 1.5, 2.0, 1.5], [s * 4.2, 4.6, 1.0, 1.1, 1.6, 1.1], [s * 5.6, 5.0, 1.4, 0.8, 1.2, 0.8]];
    segs.forEach((q, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(q[3], q[4], q[5]), i < 2 ? hornDark : horn); m.position.set(q[0], q[1], q[2]); m.castShadow = true; g.add(m); });
    g.position.set(s * 3.2, 7.6, 0.5);
    ch.bones.head.add(g);
  }
  // hombreras metálicas
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9ccd6, metalness: 0.85, roughness: 0.3 });
  const metalD = new THREE.MeshStandardMaterial({ color: 0x5a5e6a, metalness: 0.8, roughness: 0.4 });
  for (const [bone, s] of [['armRU', -1], ['armLU', 1]]) {
    const g = new THREE.Group();
    const a = new THREE.Mesh(new THREE.BoxGeometry(7, 4, 7), metal); a.position.set(s * 0.8, 1.6, 0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(5, 2, 5.6), metalD); b.position.set(s * 1.2, 4, 0);
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4, 1.4), metal); c.position.set(s * 2.5, 6, 0);
    for (const m of [a, b, c]) { m.castShadow = true; g.add(m); }
    ch.bones[bone].add(g);
  }
  // púas en la espalda
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3 - i * 0.6, 1.6), hornDark); m.position.set(0, 3 - i * 3.5, -2.8); m.rotation.x = -0.5; ch.bones.spine.add(m); }
  return ch;
}

export function makeKnight() { return npc(knightSkin(), 'knight', false, true); }

// ---------- Hacha dorada ----------
let _axeSprite = null;
export function makeAxe(scale = 1.5) {
  _axeSprite ||= axeSprite();
  const mesh = extrudeSprite(_axeSprite, {
    voxel: scale, depth: 1.4,
    metalFn: (p) => { const isWood = p[0] < 130 && p[2] < 60 && p[1] < 80; return isWood ? { r: 0.8, m: 0.0 } : { r: 0.42, m: 0.9 }; },
    emissiveFn: (p) => (p[0] > 240 && p[1] < 140 ? [255, 120, 40] : [0, 0, 0]),
  });
  mesh.material.envMapIntensity = 1.0;
  // origen en la empuñadura (px 7,27), mango alineado con +Y
  const S = 32;
  const gx = (7 - S / 2 + 0.5) * scale, gy = (S / 2 - 27 - 0.5) * scale;
  mesh.position.set(-gx, -gy, 0);
  const inner = new THREE.Group(); inner.add(mesh);
  inner.rotation.z = 39 * DEG; // el mango (39° desde la vertical) pasa a apuntar a +Y
  const root = new THREE.Group(); root.add(inner);
  root.userData.mesh = mesh;
  return root;
}

// ---------- Escenarios de bloques ----------
export function setCourtyard(A, { wallZ = -4, width = 16, height = 9, lanterns = true, floor = 'cobble', wall = 'darkBricks', pillar = 'stoneBricks', floorDepth = [-3, 8] } = {}) {
  const w = new VoxelWorld(A.atlas);
  w.fill(-width, -1, floorDepth[0], width, -1, floorDepth[1], floor);
  w.fill(-width, -2, floorDepth[0], width, -2, floorDepth[1], floor);
  w.fill(-width, 0, wallZ, width, height, wallZ, wall);
  w.fill(-width, 0, wallZ - 1, width, height, wallZ - 1, wall);
  for (let x = -width; x <= width; x += 6) {
    w.fill(x, 0, wallZ + 1, x + 1, height, wallZ + 1, pillar);
    if (lanterns) w.set(x, 4, wallZ + 2, 'lantern');
  }
  // remate superior
  for (let x = -width; x <= width; x += 2) w.set(x, height + 1, wallZ, wall);
  return w.build();
}

export function setThroneRoom(A) {
  const w = new VoxelWorld(A.atlas);
  w.fill(-12, -1, -9, 12, -1, 8, 'smoothStone');
  w.fill(-2, -1, -9, 1, -1, 8, 'carpet');
  w.fill(-12, 0, -9, 12, 10, -9, 'stoneBricks');
  w.fill(-12, 0, -9, -12, 10, 8, 'stoneBricks');
  w.fill(12, 0, -9, 12, 10, 8, 'stoneBricks');
  for (const x of [-8, -4, 3, 7]) { w.fill(x, 0, -8, x, 10, -8, 'darkBricks'); }
  for (const x of [-6, 5]) { w.fill(x, 3, -8, x, 7, -8, 'banner'); }
  // trono
  w.fill(-2, 0, -8, 1, 0, -6, 'gold');
  w.fill(-1, 1, -8, 0, 4, -8, 'redWool');
  w.fill(-2, 1, -8, -2, 2, -7, 'gold'); w.fill(1, 1, -8, 1, 2, -7, 'gold');
  w.set(-1, 5, -8, 'gold'); w.set(0, 5, -8, 'gold');
  for (const x of [-8, -4, 3, 7]) w.set(x, 6, -7, 'lantern');
  for (const z of [-4, 2]) { w.set(-11, 5, z, 'lantern'); w.set(11, 5, z, 'lantern'); }
  return w.build();
}

export function setBattlements(A) {
  const w = new VoxelWorld(A.atlas);
  w.fill(-10, -1, -6, 14, -1, 6, 'smoothStone');
  w.fill(-10, -2, -6, 14, -6, 6, 'stoneBricks');
  // muro alto a la izquierda que se aleja
  w.fill(-12, 0, -30, -9, 12, 4, 'stoneBricks');
  for (let z = -30; z <= 4; z += 2) w.fill(-12, 13, z, -9, 13, z, 'stoneBricks');
  // almenas al frente
  for (let x = -8; x <= 14; x += 2) w.set(x, 0, 6, 'stoneBricks');
  // torre lejana
  w.fill(18, -12, -40, 24, 18, -34, 'stoneBricks');
  for (let x = 18; x <= 24; x += 2) { w.set(x, 19, -40, 'stoneBricks'); w.set(x, 19, -34, 'stoneBricks'); }
  return w.build();
}

export function setTown(A, seed = 13) {
  const w = new VoxelWorld(A.atlas);
  const rng = mulberry32(seed);
  w.fill(-30, -1, -30, 30, -1, 30, 'cobble');
  w.fill(-30, -2, -30, 30, -2, 30, 'dirt');
  const house = (x0, z0, wx, wz, h, facing) => {
    w.fill(x0, 0, z0, x0 + wx - 1, h, z0 + wz - 1, 'plaster');
    // vigas y esquinas
    for (const [x, z] of [[x0, z0], [x0 + wx - 1, z0], [x0, z0 + wz - 1], [x0 + wx - 1, z0 + wz - 1]]) w.fill(x, 0, z, x, h, z, 'log');
    for (let x = x0; x < x0 + wx; x++) { w.set(x, h, z0, 'log'); w.set(x, h, z0 + wz - 1, 'log'); w.set(x, 0, z0, 'warmStone'); w.set(x, 0, z0 + wz - 1, 'warmStone'); }
    for (let z = z0; z < z0 + wz; z++) { w.set(x0, h, z, 'log'); w.set(x0 + wx - 1, h, z, 'log'); w.set(x0, 0, z, 'warmStone'); w.set(x0 + wx - 1, 0, z, 'warmStone'); }
    // ventanas
    for (let y = 2; y < h; y += 3) {
      for (let x = x0 + 2; x < x0 + wx - 2; x += 2) { w.set(x, y, z0, rng() < 0.3 ? 'windowLit' : 'window'); w.set(x, y, z0 + wz - 1, 'window'); }
      for (let z = z0 + 2; z < z0 + wz - 2; z += 2) { w.set(x0, y, z, 'window'); w.set(x0 + wx - 1, y, z, rng() < 0.3 ? 'windowLit' : 'window'); }
    }
    // tejado escalonado
    const ridgeAlongX = wx >= wz;
    const half = Math.ceil((ridgeAlongX ? wz : wx) / 2);
    for (let i = 0; i <= half; i++) {
      const y = h + 1 + i;
      if (ridgeAlongX) { w.fill(x0 - 1, y, z0 - 1 + i, x0 + wx, y, z0 - 1 + i, 'roof'); w.fill(x0 - 1, y, z0 + wz - i, x0 + wx, y, z0 + wz - i, 'roof'); if (i < half) { w.fill(x0, y, z0 + i, x0, y, z0 + wz - 1 - i, 'plaster'); w.fill(x0 + wx - 1, y, z0 + i, x0 + wx - 1, y, z0 + wz - 1 - i, 'plaster'); } }
      else { w.fill(x0 - 1 + i, y, z0 - 1, x0 - 1 + i, y, z0 + wz, 'roof'); w.fill(x0 + wx - i, y, z0 - 1, x0 + wx - i, y, z0 + wz, 'roof'); if (i < half) { w.fill(x0 + i, y, z0, x0 + wx - 1 - i, y, z0, 'plaster'); w.fill(x0 + i, y, z0 + wz - 1, x0 + wx - 1 - i, y, z0 + wz - 1, 'plaster'); } }
    }
  };
  // anillo de casas alrededor de la plaza (el héroe en el centro mirando a +Z, cámara delante)
  house(-22, -26, 9, 7, 7); house(-11, -27, 8, 8, 9); house(-1, -26, 9, 7, 6); house(10, -27, 8, 8, 8); house(20, -25, 7, 7, 7);
  house(-28, -14, 7, 9, 6); house(22, -14, 7, 9, 8);
  house(-28, -2, 7, 8, 7); house(23, -2, 7, 8, 6);
  // fuente en la plaza
  w.fill(-2, 0, -8, 2, 0, -4, 'smoothStone'); w.fill(-1, 1, -7, 1, 1, -5, 'smoothStone');
  return w.build({ roughness: 0.85 });
}

export function setTowerTop(A) {
  const w = new VoxelWorld(A.atlas);
  w.fill(-4, -1, -4, 4, -1, 4, 'stoneBricks');
  w.fill(-4, -14, -4, 4, -2, 4, 'stoneBricks');
  for (let x = -4; x <= 4; x += 2) { w.set(x, 0, 4, 'stoneBricks'); w.set(x, 0, -4, 'stoneBricks'); }
  for (let z = -4; z <= 4; z += 2) { w.set(4, 0, z, 'stoneBricks'); w.set(-4, 0, z, 'stoneBricks'); }
  return w.build();
}

export function setRubble(A, seed = 17) {
  const w = new VoxelWorld(A.atlas);
  const rng = mulberry32(seed);
  w.fill(-20, -1, -20, 20, -1, 12, 'cobble');
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rng() * 40 - 20), z = Math.floor(rng() * 30 - 22);
    if (Math.abs(x) < 3 && z > -4) continue;
    const h = rng() < 0.2 ? Math.floor(rng() * 4) : 0;
    for (let y = 0; y <= h; y++) w.set(x, y, z, rng() < 0.5 ? 'darkBricks' : 'cobble');
  }
  // columnas rotas
  for (const [x, z, h] of [[-9, -10, 7], [7, -12, 5], [-15, -6, 4], [13, -4, 6], [2, -18, 9]]) { w.fill(x, 0, z, x + 1, h, z + 1, 'stoneBricks'); w.set(x, h + 1, z, 'stoneBricks'); }
  return w.build();
}

// Fondo de gradiente (para tomas abstractas / emocionales)
export function makeBackdrop({ colors = ['#2a0f3a', '#ff7ab0'], center = [0.5, 0.45], mode = 'radial', bubbles = 0, size = [800, 500], z = -300, rays = 0 } = {}) {
  const uniforms = { uC0: { value: new THREE.Color(colors[0]) }, uC1: { value: new THREE.Color(colors[1]) }, uC2: { value: new THREE.Color(colors[2] || colors[1]) }, uCenter: { value: new THREE.Vector2(...center) }, uTime: { value: 0 }, uBubbles: { value: bubbles }, uRays: { value: rays } };
  const mat = new THREE.ShaderMaterial({
    uniforms, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uC0, uC1, uC2; uniform vec2 uCenter; uniform float uTime, uBubbles, uRays; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5); }
      void main(){
        vec2 d = vUv - uCenter; d.x *= 1.6;
        float r = length(d);
        vec3 c = mix(uC1, uC0, smoothstep(0.0, 0.85, r));
        c = mix(c, uC2, smoothstep(0.25, 0.0, r) * 0.6);
        if (uRays > 0.0) { float a = atan(d.y, d.x); float ray = pow(0.5 + 0.5*sin(a*14.0 + uTime*0.8), 6.0); c += uC2 * ray * uRays * smoothstep(0.9, 0.1, r); }
        if (uBubbles > 0.0) {
          for (int i = 0; i < 26; i++) {
            float fi = float(i);
            vec2 p = vec2(h(vec2(fi, 1.0)), fract(h(vec2(fi, 2.0)) + uTime * (0.03 + 0.05*h(vec2(fi,3.0)))));
            float rad = 0.015 + 0.05*h(vec2(fi, 4.0));
            vec2 q = vUv - p; q.x *= 1.6;
            float dd = length(q);
            float ring = smoothstep(rad, rad*0.85, dd) * (0.35 + 0.65*smoothstep(rad*0.55, rad, dd));
            c += vec3(1.0) * ring * 0.35 * uBubbles;
          }
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
  m.position.z = z; m.renderOrder = -5;
  m.userData.uniforms = uniforms;
  return m;
}

// Capa de nubes "esponjosas" (sprites) para mar de nubes
export function makeCloudSea({ n = 60, seed = 3, y = -120, spread = 900, size = [120, 260], color = '#ffffff', shadow = '#c8b8d8' } = {}) {
  const c = makeCanvas(256, 256); const ctx = c.getContext('2d');
  const rng = mulberry32(seed);
  for (let i = 0; i < 26; i++) {
    const x = 128 + (rng() - 0.5) * 120, yy = 140 + (rng() - 0.5) * 50, r = 30 + rng() * 45;
    const g = ctx.createRadialGradient(x, yy - r * 0.2, 0, x, yy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.6, 'rgba(250,245,250,0.7)'); g.addColorStop(1, 'rgba(240,230,245,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, yy, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const grp = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: new THREE.Color(color).lerp(new THREE.Color(shadow), rng() * 0.5), fog: true }));
    const sz = size[0] + rng() * (size[1] - size[0]);
    s.scale.set(sz * 1.8, sz, 1);
    s.position.set((rng() - 0.5) * spread, y + rng() * 30, -rng() * spread * 0.9 + 100);
    grp.add(s);
  }
  return grp;
}
