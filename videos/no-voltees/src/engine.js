// Motor: personajes de bloques con skins de 64x64, texturas pixel-art y utilidades.
import * as THREE from 'three';

export const W = 720, H = 1280, FPS = 24;
export const S = 1 / 16; // 1 píxel de skin = 1/16 de bloque

// ---------- utilidades ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const seg = (t, a, b) => clamp((t - a) / (b - a)); // 0..1 dentro de [a,b]
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// ---------- texturas ----------
function nearest(t) {
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function pixTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = nearest(new THREE.CanvasTexture(c));
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.userData.canvas = c;
  return t;
}
function noise(g, w, h, colors, seed) {
  const r = rng(seed);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    g.fillStyle = colors[Math.floor(r() * colors.length)]; g.fillRect(x, y, 1, 1);
  }
}
const P = (g, x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

export const T = {};
export function makeTextures() {
  T.grass = (rep) => pixTex(16, 16, (g) => noise(g, 16, 16, ['#5fa83a', '#6bb944', '#58a034', '#73c04a', '#4f9530'], 1), rep);
  T.dirt = (rep) => pixTex(16, 16, (g) => noise(g, 16, 16, ['#8a5a32', '#7a4f2b', '#966640', '#6e4526'], 2), rep);
  T.stone = (rep) => pixTex(16, 16, (g) => noise(g, 16, 16, ['#8d8d8d', '#7d7d7d', '#9a9a9a', '#747474'], 3), rep);
  T.planks = (rep) => pixTex(16, 16, (g) => {
    noise(g, 16, 16, ['#b88a55', '#c4965e', '#ad804c'], 4);
    for (let y = 3; y < 16; y += 4) P(g, 0, y, '#7d5a32', 16, 1);
    P(g, 5, 0, '#7d5a32', 1, 3); P(g, 11, 4, '#7d5a32', 1, 3); P(g, 3, 8, '#7d5a32', 1, 3); P(g, 9, 12, '#7d5a32', 1, 3);
  }, rep);
  T.roof = (rep) => pixTex(16, 16, (g) => {
    noise(g, 16, 16, ['#9c3b2e', '#8a3328', '#a8443a'], 5);
    for (let y = 3; y < 16; y += 4) P(g, 0, y, '#5e231b', 16, 1);
  }, rep);
  T.bark = (rep) => pixTex(16, 16, (g) => {
    noise(g, 16, 16, ['#6b4a2b', '#5c3f24', '#7a5634', '#4f361f'], 6);
    for (let x = 1; x < 16; x += 4) P(g, x, 0, '#3f2a17', 1, 16);
  }, rep);
  T.leaves = (rep, seed = 7, pal) => pixTex(16, 16, (g) => noise(g, 16, 16, pal || ['#3f8f2f', '#2f7a24', '#4fa63a', '#2a6b20', '#3a8a2a'], seed), rep);
  T.dryLeaf = () => pixTex(8, 8, (g) => noise(g, 8, 8, ['#c8782a', '#b0601f', '#d9963c', '#8f4a18'], 9));
  T.face = (kind) => pixTex(16, 16, (g) => {
    noise(g, 16, 16, ['#6b4a2b', '#5c3f24', '#7a5634', '#4f361f'], 6);
    if (kind === 'old') {
      P(g, 3, 4, '#cfcfcf', 4, 1); P(g, 9, 4, '#cfcfcf', 4, 1);
      P(g, 4, 6, '#111', 2, 2); P(g, 10, 6, '#111', 2, 2); P(g, 4, 6, '#fff'); P(g, 10, 6, '#fff');
      P(g, 2, 10, '#d8d8d8', 12, 5); P(g, 4, 9, '#e6e6e6', 8, 1); P(g, 6, 11, '#5a3220', 4, 1);
    } else {
      P(g, 3, 5, '#2a1a0e', 4, 1); P(g, 9, 5, '#2a1a0e', 4, 1); P(g, 6, 4, '#2a1a0e'); P(g, 9, 4, '#2a1a0e');
      P(g, 4, 6, '#111', 2, 2); P(g, 10, 6, '#111', 2, 2); P(g, 4, 6, '#9fd0ff'); P(g, 10, 6, '#9fd0ff');
      P(g, 5, 9, '#7fc4ff', 1, 2); // lágrima
      P(g, 6, 12, '#2a1a0e', 4, 1); P(g, 5, 13, '#2a1a0e'); P(g, 10, 13, '#2a1a0e');
    }
  });
  T.bonsaiFace = (wink) => pixTex(16, 16, (g) => {
    noise(g, 16, 16, ['#3f8f2f', '#2f7a24', '#4fa63a', '#2a6b20'], 11);
    if (wink) P(g, 3, 6, '#111', 3, 1); else { P(g, 3, 5, '#111', 2, 2); P(g, 3, 5, '#fff'); }
    P(g, 10, 5, '#111', 2, 2); P(g, 10, 5, '#fff');
    for (const [x, y] of [[9, 4], [10, 3], [11, 3], [12, 4], [12, 5], [12, 6], [11, 7], [10, 7], [9, 6], [9, 5]]) P(g, x, y, '#e6b42a');
    P(g, 12, 8, '#e6b42a', 1, 3);
    P(g, 2, 9, '#7a4a20', 12, 2); P(g, 1, 11, '#7a4a20', 2, 1); P(g, 13, 11, '#7a4a20', 2, 1);
  });
}

// ---------- personajes ----------
const skins = {}; const mats = {};
export async function loadSkins(names) {
  const L = new THREE.TextureLoader();
  await Promise.all(names.map(async (n) => { skins[n] = nearest(await L.loadAsync('skins/' + n + '.png')); }));
}
function skinMat(name) {
  if (!mats[name]) mats[name] = new THREE.MeshLambertMaterial({ map: skins[name], alphaTest: 0.5, side: THREE.DoubleSide });
  return mats[name];
}
// ejes (u, v) de cada cara de BoxGeometry: +x, -x, +y, -y, +z, -z
const AX = [[[2, -1], [1, 1]], [[2, 1], [1, 1]], [[0, 1], [2, -1]], [[0, 1], [2, 1]], [[0, 1], [1, 1]], [[0, -1], [1, 1]]];
const rects = (ox, oy, w, h, d) => [[ox + d + w, oy + d, d, h], [ox, oy + d, d, h], [ox + d, oy, w, d], [ox + d + w, oy, w, d], [ox + d, oy + d, w, h], [ox + 2 * d + w, oy + d, w, h]];
function skinBox(w, h, d, inf, rc) {
  const dims = [(w + 2 * inf) * S, (h + 2 * inf) * S, (d + 2 * inf) * S];
  const g = new THREE.BoxGeometry(...dims);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) {
    const [[ua, us], [va, vs]] = AX[f]; const [rx, ry, rw, rh] = rc[f];
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k, p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      const nu = (us * p[ua] + dims[ua] / 2) / dims[ua], nv = (vs * p[va] + dims[va] / 2) / dims[va];
      uv.setXY(i, (rx + 0.02 + nu * (rw - 0.04)) / 64, 1 - (ry + 0.02 + (1 - nv) * (rh - 0.04)) / 64);
    }
  }
  return g;
}
const PARTS = {
  head: [[0, 0, 8, 8, 8], [32, 0, 8, 8, 8], 0.5],
  body: [[16, 16, 8, 12, 4], [16, 32, 8, 12, 4], 0.25],
  armR: [[40, 16, 4, 12, 4], [40, 32, 4, 12, 4], 0.25],
  armL: [[32, 48, 4, 12, 4], [48, 48, 4, 12, 4], 0.25],
  legR: [[0, 16, 4, 12, 4], [0, 32, 4, 12, 4], 0.25],
  legL: [[16, 48, 4, 12, 4], [0, 48, 4, 12, 4], 0.25],
};
const box = (w, h, d, color, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z); return m;
};
export { box };

export function makeChar(name, opts = {}) {
  const m = skinMat(name);
  const part = (k) => {
    const [b, o, inf] = PARTS[k]; const g = new THREE.Group();
    const mb = new THREE.Mesh(skinBox(b[2], b[3], b[4], 0, rects(...b)), m);
    const mo = new THREE.Mesh(skinBox(b[2], b[3], b[4], inf, rects(...o)), m);
    g.add(mb, mo); return { g, mb, mo };
  };
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const head = part('head'), body = part('body'), aR = part('armR'), aL = part('armL'), lR = part('legR'), lL = part('legL');
  head.g.position.y = 24 * S; head.mb.position.y = head.mo.position.y = 4 * S;
  body.g.position.y = 18 * S;
  aR.g.position.set(-6 * S, 22 * S, 0); aL.g.position.set(6 * S, 22 * S, 0);
  for (const a of [aR, aL]) a.mb.position.y = a.mo.position.y = -4 * S;
  lR.g.position.set(-2 * S, 12 * S, 0); lL.g.position.set(2 * S, 12 * S, 0);
  for (const l of [lR, lL]) l.mb.position.y = l.mo.position.y = -6 * S;
  tilt.add(head.g, body.g, aR.g, aL.g, lR.g, lL.g);

  if (opts.tophat) { // sombrero de copa del alcalde
    head.g.add(box(12 * S, 1 * S, 12 * S, 0x151212, 0, 8.6 * S, 0));
    head.g.add(box(8.4 * S, 7 * S, 8.4 * S, 0x1d1a1a, 0, 12.5 * S, 0));
    head.g.add(box(8.6 * S, 1.2 * S, 8.6 * S, 0xdff2ea, 0, 9.8 * S, 0));
  }
  if (opts.ears) { // orejas de oso
    head.g.add(box(2.5 * S, 2.5 * S, 1.5 * S, 0x6e4628, -3 * S, 9 * S, 0));
    head.g.add(box(2.5 * S, 2.5 * S, 1.5 * S, 0x6e4628, 3 * S, 9 * S, 0));
  }
  if (opts.scale) root.scale.setScalar(opts.scale);

  const c = { root, tilt, head: head.g, armR: aR.g, armL: aL.g, legR: lR.g, legL: lL.g, body: body.g };
  c.pose = (p = {}) => {
    const w = p.walk || 0, wa = p.walkAmt ?? (p.walk ? 1 : 0);
    const hug = p.hug || 0, point = p.point || 0, up = p.armsUp || 0, hold = p.hold || 0;
    lR.g.rotation.x = Math.sin(w) * 0.7 * wa; lL.g.rotation.x = -Math.sin(w) * 0.7 * wa;
    const swing = Math.sin(w) * 0.6 * wa;
    aR.g.rotation.set(-swing - hug * 1.35 - point * 1.5 - up * 2.8 - hold * 0.9, 0, hug * 0.35 - up * 0.3);
    aL.g.rotation.set(swing - hug * 1.35 - up * 2.8 - (p.holdL || 0) * 0.9, 0, -hug * 0.35 + up * 0.3);
    head.g.rotation.set(p.nod || 0, p.look || 0, p.tiltHead || 0);
    tilt.rotation.x = -(p.faint || 0) * Math.PI / 2;
    tilt.rotation.z = p.lean || 0;
    tilt.position.x = p.shake ? Math.sin(p.shake * 60) * 0.03 : 0;
  };
  c.pose();
  return c;
}

// ---------- escenografía ----------
export function ground(scene, kind = 'grass', size = 80) {
  const t = (kind === 'grass' ? T.grass : kind === 'dirt' ? T.dirt : kind === 'planks' ? T.planks : T.stone)([size, size]);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshLambertMaterial({ map: t }));
  m.rotation.x = -Math.PI / 2; scene.add(m); return m;
}
export function path(scene, x, z, w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: T.dirt([w, d]) }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.01, z); scene.add(m); return m;
}
export function house(scene, x, z, rotY = 0, w = 4, h = 3, d = 4, sign) {
  const g = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ map: T.planks([w, h]) }));
  walls.position.y = h / 2; g.add(walls);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.82, 1.8, 4), new THREE.MeshLambertMaterial({ map: T.roof([3, 2]) }));
  roof.rotation.y = Math.PI / 4; roof.position.y = h + 0.9; g.add(roof);
  g.add(box(0.9, 1.7, 0.05, 0x4a2c16, 0, 0.85, d / 2 + 0.02));
  g.add(box(0.8, 0.8, 0.05, 0xa9d8ff, -w / 3.2, 1.9, d / 2 + 0.02));
  g.add(box(0.8, 0.8, 0.05, 0xa9d8ff, w / 3.2, 1.9, d / 2 + 0.02));
  if (sign) { const s = textPlane(sign, 2.4, 0.7, '#f4e3b5', '#5a3a1a'); s.position.set(0, h - 0.35, d / 2 + 0.04); g.add(s); }
  g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g); return g;
}
export function tree(scene, x, z, o = {}) {
  const g = new THREE.Group(); const h = o.h || 3;
  const bark = new THREE.MeshLambertMaterial({ map: T.bark() });
  for (let i = 0; i < h; i++) {
    const mats = [bark, bark, bark, bark, bark, bark];
    if (o.face && i === 1) mats[4] = new THREE.MeshLambertMaterial({ map: T.face(o.face) });
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats); b.position.y = i + 0.5; g.add(b);
  }
  const leaves = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 3), new THREE.MeshLambertMaterial({ map: T.leaves([3, 2], o.seed || 7, o.pal) }));
  leaves.position.y = h + 0.8; g.add(leaves);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 1.6), leaves.material); top.position.y = h + 2.2; g.add(top);
  g.position.set(x, 0, z); g.rotation.y = o.rot || 0; scene.add(g);
  g.userData = { leaves, top };
  return g;
}
export function textPlane(text, w, h, bg, fg, font = 'bold 64px DejaVu Sans') {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(5, 5, c.width - 10, c.height - 10);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = text.split('\n'); let size = parseInt(font.match(/(\d+)px/)[1]);
  const fit = () => { g.font = font.replace(/\d+px/, size + 'px'); return Math.max(...lines.map((l) => g.measureText(l).width)); };
  while (fit() > c.width - 40 || size * lines.length * 1.15 > c.height - 30) size -= 2;
  lines.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.15));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
  return m;
}
export function sky(scene, kind) {
  if (kind === 'night') {
    scene.background = new THREE.Color(0x0b1433); scene.fog = new THREE.Fog(0x0b1433, 10, 34);
    scene.add(new THREE.HemisphereLight(0x9fb3f0, 0x2a3350, 1.7));
    const moon = new THREE.DirectionalLight(0xc8d8ff, 1.6); moon.position.set(-4, 10, 6); scene.add(moon);
    const rim = new THREE.DirectionalLight(0x8fb0ff, 1.2); rim.position.set(3, 4, 10); scene.add(rim);
  } else if (kind === 'dusk') {
    scene.background = new THREE.Color(0x3a2a5c); scene.fog = new THREE.Fog(0x3a2a5c, 12, 40);
    scene.add(new THREE.HemisphereLight(0xffb48a, 0x2a2a50, 1.5));
    const l = new THREE.DirectionalLight(0xff9a6a, 1.3); l.position.set(-6, 5, 4); scene.add(l);
    const rim = new THREE.DirectionalLight(0x9fb0ff, 1.0); rim.position.set(4, 4, 8); scene.add(rim);
  } else if (kind === 'dawn') {
    scene.background = new THREE.Color(0xf7c49a); scene.fog = new THREE.Fog(0xf7c49a, 16, 50);
    scene.add(new THREE.HemisphereLight(0xfff0d8, 0x6a5a40, 1.5));
    const l = new THREE.DirectionalLight(0xffd0a0, 1.5); l.position.set(4, 6, 8); scene.add(l);
  } else if (kind === 'warm') {
    scene.background = new THREE.Color(0x231a3d); scene.fog = new THREE.Fog(0x231a3d, 10, 34);
    scene.add(new THREE.HemisphereLight(0xffc98a, 0x302040, 1.3));
    const l = new THREE.DirectionalLight(0xffd7a0, 1.2); l.position.set(3, 8, 6); scene.add(l);
  } else if (kind === 'indoor') {
    scene.background = new THREE.Color(0x2b2030);
    scene.add(new THREE.HemisphereLight(0xfff0d8, 0x403020, 1.4));
    const l = new THREE.PointLight(0xffd59a, 25, 12); l.position.set(1.5, 3, 2.5); scene.add(l);
  } else if (kind === 'sepia') {
    scene.background = new THREE.Color(0xc9a878); scene.fog = new THREE.Fog(0xc9a878, 10, 30);
    scene.add(new THREE.HemisphereLight(0xffe2b0, 0x6a5030, 1.5));
    const l = new THREE.DirectionalLight(0xffe6c0, 1); l.position.set(3, 8, 5); scene.add(l);
  } else {
    scene.background = new THREE.Color(0x8fcdfb); scene.fog = new THREE.Fog(0x8fcdfb, 22, 60);
    scene.add(new THREE.HemisphereLight(0xdff1ff, 0x5c7a3a, 1.3));
    const sun = new THREE.DirectionalLight(0xfff3d6, 1.4); sun.position.set(5, 10, 7); scene.add(sun);
  }
}
export function cam(camera, p, l) { camera.position.set(...p); camera.lookAt(...l); }
export function camLerp(camera, p0, p1, l0, l1, t) {
  t = ease(t);
  camera.position.set(lerp(p0[0], p1[0], t), lerp(p0[1], p1[1], t), lerp(p0[2], p1[2], t));
  camera.lookAt(lerp(l0[0], l1[0], t), lerp(l0[1], l1[1], t), lerp(l0[2], l1[2], t));
}
export function newCamera(fov = 50) { return new THREE.PerspectiveCamera(fov, W / H, 0.05, 200); }

// Pareja que se acerca y se abraza entre tA y tB (segundos locales)
export function hugPair(A, B, cx, cz, lt, tA, tB, far = 1.3) {
  const k = ease(seg(lt, tA, tB));
  const d = lerp(far, 0.4, k);
  A.root.position.set(cx - d / 2, 0, cz); A.root.rotation.y = Math.PI / 2;
  B.root.position.set(cx + d / 2, 0, cz); B.root.rotation.y = -Math.PI / 2;
  const walking = lt > tA && lt < tB;
  const hug = ease(seg(lt, tB - 0.4, tB + 0.2));
  const sway = hug > 0.9 ? Math.sin(lt * 5) * 0.06 : 0;
  A.pose({ walk: walking ? lt * 10 : 0, hug }); B.pose({ walk: walking ? lt * 10 + 1 : 0, hug });
  A.tilt.rotation.z = sway; B.tilt.rotation.z = -sway;
}
