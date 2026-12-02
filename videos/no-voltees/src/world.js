// Mundo con vida: accesorios de personajes, fantasmita, perro, camión de mudanza,
// pueblo de colores con humo, banderitas, pájaros y vecinos caminando, y bosque de noche.
import * as THREE from 'three';
import { makeChar, box, T, pixTex, textPlane, ground, path, tree, rng, ease, seg, lerp, S } from './engine.js';

const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });

// ---------- personajes con accesorios ----------
// acc: fedora, witch, catEars:'#hex', frogEyes, horns, tail:'#hex', antennas, cap:'#hex',
//      longHair:'#hex', mirror, scale
export function char(name, acc = {}) {
  const c = makeChar(name, { scale: acc.scale });
  const H = c.head;
  if (c.designed) acc = { mirror: acc.mirror, scale: acc.scale };
  if (acc.fedora) {
    H.add(box(11 * S, 0.8 * S, 11 * S, 0x111114, 0, 8.4 * S, 0));
    H.add(box(8.6 * S, 4.2 * S, 8.6 * S, 0x18181c, 0, 10.8 * S, 0));
    H.add(box(8.8 * S, 1 * S, 8.8 * S, 0xe6e6ea, 0, 9.3 * S, 0));
  }
  if (acc.witch) {
    H.add(box(14 * S, 0.8 * S, 14 * S, 0x2a1a40, 0, 8.4 * S, 0));
    const tip = new THREE.Group(); tip.position.set(0, 8.8 * S, 0); H.add(tip);
    const sizes = [[8.6, 3], [6.6, 3], [4.6, 3], [2.6, 3]];
    let y = 0; sizes.forEach(([w, h], i) => {
      const b = box(w * S, h * S, w * S, i % 2 ? 0x3a2460 : 0x30204e, i * 0.6 * S, y + h * S / 2, 0); tip.add(b); y += h * S;
    });
    tip.add(box(8.8 * S, 1 * S, 8.8 * S, 0x8b5ad8, 0, 1.2 * S, 0));
    tip.rotation.z = -0.25; c.witchTip = tip;
  }
  if (acc.catEars) {
    const col = new THREE.Color(acc.catEars).getHex();
    for (const x of [-2.6, 2.6]) {
      const e = new THREE.Group(); e.position.set(x * S, 8 * S, -0.5 * S);
      e.add(box(2.6 * S, 2 * S, 1.2 * S, col, 0, 1 * S, 0)); e.add(box(1.4 * S, 1.4 * S, 1.2 * S, col, 0, 2.6 * S, 0));
      e.add(box(1.2 * S, 1 * S, 0.2 * S, 0xffd0de, 0, 1.2 * S, 0.65 * S));
      H.add(e); (c.ears = c.ears || []).push(e);
    }
  }
  if (acc.frogEyes) {
    for (const x of [-2.5, 2.5]) {
      const e = new THREE.Group(); e.position.set(x * S, 8.5 * S, 0.5 * S);
      e.add(box(3.2 * S, 2.8 * S, 3.2 * S, 0x5f9b4c, 0, 1 * S, 0));
      e.add(box(2.2 * S, 2 * S, 0.3 * S, 0xffffff, 0, 1.2 * S, 1.65 * S));
      e.add(box(1 * S, 1 * S, 0.3 * S, 0x111111, 0, 1.2 * S, 1.75 * S));
      H.add(e); (c.ears = c.ears || []).push(e);
    }
  }
  if (acc.horns) {
    for (const x of [-2.8, 2.8]) {
      const h = new THREE.Group(); h.position.set(x * S, 8 * S, 0);
      h.add(box(1.8 * S, 1.8 * S, 1.8 * S, 0xa3192a, 0, 0.9 * S, 0));
      h.add(box(1.2 * S, 1.6 * S, 1.2 * S, 0xc4223a, x > 0 ? 0.4 * S : -0.4 * S, 2.4 * S, 0));
      H.add(h);
    }
  }
  if (acc.tail) {
    const col = new THREE.Color(acc.tail).getHex();
    const t = new THREE.Group(); t.position.set(0, 13 * S, -2.2 * S);
    for (let i = 0; i < 6; i++) t.add(box(1 * S, 1 * S, 1.6 * S, col, 0, -i * 0.9 * S, -i * 1.2 * S));
    t.add(box(2.4 * S, 2.4 * S, 0.8 * S, col, 0, -5.5 * S, -7.5 * S));
    c.tilt.add(t); c.tail = t;
  }
  if (acc.antennas) {
    for (const x of [-2, 2]) {
      const a = box(0.6 * S, 5 * S, 0.6 * S, 0x222228, x * S, 10.5 * S, 0); a.rotation.z = x > 0 ? -0.35 : 0.35; H.add(a);
      H.add(box(1.2 * S, 1.2 * S, 1.2 * S, 0x111111, x * 1.9 * S, 13 * S, 0));
    }
    // pantalla que parpadea
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(6 * S, 6 * S), new THREE.MeshBasicMaterial({ color: 0x9fb8ff, transparent: true, opacity: 0 }));
    scr.position.set(0, 4 * S, 4.02 * S); H.add(scr); c.screen = scr;
  }
  if (acc.cap) {
    const col = new THREE.Color(acc.cap).getHex();
    H.add(box(8.8 * S, 2.6 * S, 8.8 * S, col, 0, 8.4 * S, 0));
    H.add(box(8.8 * S, 0.8 * S, 4.5 * S, col, 0, 7.4 * S, 6 * S));
    H.add(box(2 * S, 1.2 * S, 0.3 * S, 0x111111, 0, 8.6 * S, 4.5 * S));
  }
  if (acc.longHair) {
    const col = new THREE.Color(acc.longHair).getHex();
    const hb = box(8.6 * S, 11 * S, 1.6 * S, col, 0, 19.5 * S, -2.6 * S); c.tilt.add(hb); c.hairBack = hb;
    const hb2 = box(9 * S, 3 * S, 2 * S, col, 0, 14.2 * S, -2.8 * S); c.tilt.add(hb2);
  }
  if (acc.mirror) {
    const m = new THREE.Group(); m.position.set(0, (c.topY ?? 8.5) * S - 0.3 * S, -1 * S);
    m.add(box(0.6 * S, 5 * S, 0.6 * S, 0x8a8a90, 0, 2.5 * S, 0));
    m.add(box(5 * S, 3.6 * S, 0.6 * S, 0x5a3a20, 0, 6 * S, 0));
    const glass = box(4.2 * S, 2.8 * S, 0.3 * S, 0xbfe6ff, 0, 6 * S, 0.35 * S); glass.material.emissive = new THREE.Color(0x335566);
    m.add(glass); m.rotation.x = 0.35; H.add(m); c.mirror = m;
  }
  return c;
}

// ---------- fantasmita ----------
function ghostFace(kind) {
  return pixTex(16, 16, (g) => {
    g.fillStyle = '#f4f4fa'; g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#101018';
    if (kind === 'happy') {
      for (const x of [3, 10]) { g.fillRect(x, 6, 1, 1); g.fillRect(x + 1, 5, 1, 1); g.fillRect(x + 2, 6, 1, 1); }
      g.fillRect(6, 10, 4, 1); g.fillRect(5, 9, 1, 1); g.fillRect(10, 9, 1, 1);
      g.fillStyle = '#f7a8c0'; g.fillRect(2, 8, 2, 1); g.fillRect(12, 8, 2, 1);
    } else if (kind === 'sad') {
      g.fillRect(3, 5, 3, 3); g.fillRect(10, 5, 3, 3); g.fillStyle = '#ffffff'; g.fillRect(4, 5, 1, 1); g.fillRect(11, 5, 1, 1);
      g.fillStyle = '#101018'; g.fillRect(6, 11, 4, 1); g.fillRect(5, 12, 1, 1); g.fillRect(10, 12, 1, 1);
      g.fillStyle = '#8fd0ff'; g.fillRect(4, 8, 1, 2); g.fillRect(11, 8, 1, 2);
    } else {
      g.fillRect(3, 5, 3, 4); g.fillRect(10, 5, 3, 4); g.fillStyle = '#ffffff'; g.fillRect(4, 5, 1, 1); g.fillRect(11, 5, 1, 1);
      g.fillStyle = '#101018'; g.fillRect(7, 10, 2, 2);
    }
  });
}
export function makeGhost(scale = 1) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const white = lam(0xf4f4fa, { emissive: 0x30303a });
  const faces = { normal: ghostFace('normal'), happy: ghostFace('happy'), sad: ghostFace('sad') };
  const faceM = new THREE.MeshLambertMaterial({ map: faces.normal, emissive: 0x30303a });
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.58), [white, white, white, white, faceM, white]);
  head.position.y = 0.95; body.add(head);
  const robe = box(0.7, 0.5, 0.62, 0xf0f0f6, 0, 0.5, 0); robe.material.emissive = new THREE.Color(0x30303a); body.add(robe);
  const frills = [];
  for (let i = 0; i < 4; i++) { const f = box(0.16, 0.18, 0.6, 0xeaeaf2, -0.27 + i * 0.18, 0.18, 0); f.material.emissive = new THREE.Color(0x2a2a34); body.add(f); frills.push(f); }
  const aL = box(0.14, 0.3, 0.14, 0xf0f0f6, -0.42, 0.62, 0), aR = box(0.14, 0.3, 0.14, 0xf0f0f6, 0.42, 0.62, 0);
  body.add(aL, aR);
  const glow = new THREE.PointLight(0xcfe0ff, 2.2, 3); glow.position.set(0, 0.8, 0.6); body.add(glow);
  root.scale.setScalar(scale);
  const g = { root, body, head, aL, aR, frills, faceM, faces, glow };
  g.face = (k) => { faceM.map = faces[k]; faceM.needsUpdate = true; };
  g.float = (t, amp = 0.08) => {
    body.position.y = 0.15 + Math.sin(t * 2.6) * amp;
    frills.forEach((f, i) => { f.position.y = 0.18 + Math.sin(t * 6 + i) * 0.03; });
    aL.rotation.z = 0.3 + Math.sin(t * 3) * 0.15; aR.rotation.z = -0.3 - Math.sin(t * 3) * 0.15;
  };
  g.float(0);
  return g;
}

// ---------- perro con collarín ----------
export function makeDog(cone = true) {
  const root = new THREE.Group();
  const c = 0xc8955a, d = 0x8a5a30;
  root.add(box(0.5, 0.35, 0.8, c, 0, 0.45, 0));
  const head = new THREE.Group(); head.position.set(0, 0.75, 0.45); root.add(head);
  head.add(box(0.42, 0.38, 0.38, c, 0, 0, 0)); head.add(box(0.22, 0.16, 0.2, 0xe0b888, 0, -0.08, 0.26));
  head.add(box(0.08, 0.06, 0.04, 0x111111, 0, -0.02, 0.37));
  for (const x of [-0.12, 0.12]) head.add(box(0.06, 0.06, 0.02, 0x111111, x, 0.06, 0.2));
  for (const x of [-0.2, 0.2]) head.add(box(0.1, 0.22, 0.14, d, x, 0.12, -0.05));
  const legs = [];
  for (const [x, z] of [[-0.16, 0.28], [0.16, 0.28], [-0.16, -0.28], [0.16, -0.28]]) { const l = box(0.12, 0.3, 0.12, d, x, 0.15, z); root.add(l); legs.push(l); }
  const tail = box(0.08, 0.08, 0.3, c, 0, 0.6, -0.5); tail.rotation.x = -0.6; root.add(tail);
  if (cone) {
    const g = new THREE.CylinderGeometry(0.42, 0.2, 0.36, 12, 1, true);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xf2f2f6, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    m.rotation.x = Math.PI / 2; m.position.z = 0.05; head.add(m);
  }
  return { root, head, legs, tail };
}

// ---------- camión de mudanza ----------
export function makeTruck() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const red = 0x2f6fd0, red2 = 0x2458a8;
  // caja de carga
  const box1 = box(2.2, 2.0, 3.4, 0xf2efe6, 0, 1.6, -0.9); body.add(box1);
  body.add(box(2.25, 0.25, 3.45, red, 0, 0.65, -0.9));
  const sign = textPlane('MUDANZAS\nEL BOSQUE', 3.0, 1.2, '#f2efe6', '#2458a8', 'bold 80px DejaVu Sans');
  sign.rotation.y = Math.PI / 2; sign.position.set(1.13, 1.7, -0.9); body.add(sign);
  const sign2 = sign.clone(); sign2.rotation.y = -Math.PI / 2; sign2.position.x = -1.13; body.add(sign2);
  // cabina
  body.add(box(2.1, 1.3, 1.4, red, 0, 1.15, 1.5));
  body.add(box(2.1, 0.5, 0.9, red2, 0, 0.75, 2.45));
  const glass = lam(0xa8dcff, { emissive: 0x224455 });
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 0.05), glass); ws.position.set(0, 1.45, 2.21); body.add(ws);
  for (const x of [-1.06, 1.06]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.9), glass); w.position.set(x, 1.45, 1.55); body.add(w); }
  for (const x of [-0.75, 0.75]) {
    const hl = box(0.35, 0.22, 0.05, 0xfff4b0, x, 0.85, 2.91); hl.material.emissive = new THREE.Color(0xffe680); body.add(hl);
  }
  body.add(box(0.9, 0.3, 0.05, 0x333338, 0, 0.75, 2.91));
  body.add(box(2.2, 0.18, 0.2, 0x9a9aa0, 0, 0.45, 2.92));
  // cajas amarradas arriba
  for (const [x, z, s] of [[-0.5, -1.6, 0.6], [0.35, -0.6, 0.5], [-0.2, 0.2, 0.45]]) body.add(box(s, s * 0.8, s, 0xc89a5c, x, 2.6 + s * 0.4, z));
  // ruedas
  const wheels = [];
  for (const [x, z] of [[-1.05, 1.7], [1.05, 1.7], [-1.05, -1.8], [1.05, -1.8]]) {
    const w = new THREE.Group(); w.position.set(x, 0.42, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), lam(0x18181a)); tire.rotation.z = Math.PI / 2; w.add(tire);
    const hub = box(0.32, 0.2, 0.2, 0xb8b8c0, x > 0 ? 0.12 : -0.12, 0, 0); w.add(hub);
    root.add(w); wheels.push(w);
  }
  const t = { root, body, wheels };
  t.drive = (dist, bounce = 0) => {
    wheels.forEach((w) => { w.rotation.x = dist / 0.42; });
    body.position.y = Math.abs(Math.sin(dist * 3)) * 0.04 * bounce;
    body.rotation.x = Math.sin(dist * 2) * 0.01 * bounce;
  };
  return t;
}

// ---------- partículas ----------
export function puffs(scene, n, x, y, z, color = 0xdddddd, size = 0.35) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.8 }));
    scene.add(m); list.push({ m, off: i / n });
  }
  return (t, speed = 0.35, rise = 2.2, spread = 0.6) => {
    for (const p of list) {
      const k = (t * speed + p.off) % 1;
      p.m.position.set(x + Math.sin((p.off + k) * 9) * spread * k, y + k * rise, z + Math.cos(p.off * 7) * 0.2);
      p.m.scale.setScalar(0.4 + k * 1.2); p.m.material.opacity = 0.75 * (1 - k);
    }
  };
}

// ---------- casas de colores ----------
const WALLS = ['#f4e9d8', '#f7d8c8', '#d9ecf2', '#f6efb8', '#e6d6f2', '#d8f0d0'];
const ROOFS = [0xc0392b, 0x2e6fb0, 0x2f8f4f, 0x8e44ad, 0xd35400, 0x34495e];
function wallTex(col, seed) {
  return (rep) => pixTex(16, 16, (g) => {
    const r = rng(seed); const c = new THREE.Color(col);
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) {
      const k = 0.92 + r() * 0.1; g.fillStyle = `rgb(${c.r * 255 * k | 0},${c.g * 255 * k | 0},${c.b * 255 * k | 0})`; g.fillRect(x, y, 1, 1);
    }
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, 15, 16, 1);
  }, rep);
}
export function niceHouse(scene, x, z, rotY = 0, o = {}) {
  const i = o.i ?? 0; const w = o.w || 4, h = o.h || 3, d = o.d || 4;
  const g = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ map: wallTex(WALLS[i % WALLS.length], 30 + i)([w, h]) }));
  walls.position.y = h / 2; g.add(walls);
  // vigas de madera en esquinas
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.22, h, 0.22, 0x6b4426, sx * (w / 2), h / 2, sz * (d / 2)));
  g.add(box(w + 0.1, 0.2, d + 0.1, 0x6b4426, 0, h, 0));
  // techo a dos aguas con bloques
  const roofC = ROOFS[i % ROOFS.length];
  const steps = 4;
  for (let s = 0; s < steps; s++) {
    const ww = w + 0.6 - s * (w + 0.6) / steps;
    g.add(box(ww, 0.45, d + 0.6, s % 2 ? roofC : new THREE.Color(roofC).multiplyScalar(0.85).getHex(), 0, h + 0.22 + s * 0.45, 0));
  }
  // puerta, ventanas con macetas
  g.add(box(0.95, 1.7, 0.08, 0x5a341a, 0, 0.85, d / 2 + 0.03));
  g.add(box(0.12, 0.12, 0.05, 0xe8c040, 0.3, 0.85, d / 2 + 0.09));
  for (const sx of [-1, 1]) {
    const win = box(0.8, 0.8, 0.06, 0xffe7a0, sx * w / 3.2, 1.9, d / 2 + 0.03); win.material.emissive = new THREE.Color(o.night ? 0xffb040 : 0x332a10); g.add(win);
    g.add(box(0.9, 0.1, 0.1, 0xffffff, sx * w / 3.2, 1.9, d / 2 + 0.07));
    g.add(box(0.1, 0.9, 0.1, 0xffffff, sx * w / 3.2, 1.9, d / 2 + 0.07));
    g.add(box(1.0, 0.25, 0.3, 0x7a4a26, sx * w / 3.2, 1.38, d / 2 + 0.18));
    for (let k = 0; k < 3; k++) g.add(box(0.18, 0.18, 0.18, [0xff5a7a, 0xffd23a, 0xb070ff][(k + i) % 3], sx * w / 3.2 - 0.3 + k * 0.3, 1.6, d / 2 + 0.2));
  }
  // chimenea
  g.add(box(0.5, 1.4, 0.5, 0x8a8a8a, w / 4, h + 1.2, -d / 5));
  if (o.sign) { const s = textPlane(o.sign, 2.4, 0.6, '#fff4d6', '#5a3a1a'); s.position.set(0, h - 0.3, d / 2 + 0.06); g.add(s); }
  g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
  const chim = new THREE.Vector3(w / 4, h + 2, -d / 5).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(new THREE.Vector3(x, 0, z));
  g.userData.smoke = puffs(scene, 6, chim.x, chim.y, chim.z, 0xe8e8e8, 0.3);
  return g;
}

function flower(scene, x, z, c) {
  scene.add(box(0.06, 0.3, 0.06, 0x3f8f2f, x, 0.15, z));
  scene.add(box(0.2, 0.2, 0.2, c, x, 0.36, z));
}
function lamp(scene, x, z) {
  scene.add(box(0.15, 2.6, 0.15, 0x2a2a2e, x, 1.3, z));
  const l = box(0.4, 0.45, 0.4, 0xfff0b0, x, 2.75, z); l.material.emissive = new THREE.Color(0xffcc55); scene.add(l);
  scene.add(box(0.5, 0.1, 0.5, 0x2a2a2e, x, 3.0, z));
}
function fence(scene, x0, x1, z) {
  for (let x = x0; x <= x1; x += 0.6) scene.add(box(0.12, 0.6, 0.12, 0xd8c8a0, x, 0.3, z));
  scene.add(box(x1 - x0, 0.08, 0.06, 0xd8c8a0, (x0 + x1) / 2, 0.45, z));
}

// banderitas de colores (papel picado) que se mueven con el viento
function bunting(scene, x0, x1, y, z) {
  const flags = []; const cols = [0xff4d6d, 0xffd23a, 0x3ac3ff, 0x7bd84a, 0xb070ff, 0xff8a3a];
  const n = Math.floor((x1 - x0) / 0.45);
  const rope = box(x1 - x0, 0.03, 0.03, 0x333333, (x0 + x1) / 2, y, z); scene.add(rope);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.4), new THREE.MeshLambertMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide }));
    const sag = Math.sin(i / (n - 1) * Math.PI) * 0.35;
    m.position.set(x0 + i * 0.45 + 0.2, y - 0.22 - sag, z); scene.add(m); flags.push(m);
  }
  return (t) => flags.forEach((f, i) => { f.rotation.x = Math.sin(t * 4 + i * 0.7) * 0.35; });
}

// pájaros que cruzan el cielo
function birds(scene, n, seed = 3) {
  const r = rng(seed); const list = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    const wl = box(0.35, 0.04, 0.12, 0x222222, -0.17, 0, 0), wr = box(0.35, 0.04, 0.12, 0x222222, 0.17, 0, 0);
    g.add(wl, wr, box(0.1, 0.08, 0.2, 0x222222)); scene.add(g);
    list.push({ g, wl, wr, y: 7 + r() * 3, z: -14 - r() * 8, off: r() * 30, sp: 1.2 + r() });
  }
  return (t) => list.forEach((b) => {
    b.g.position.set(-18 + ((t * b.sp + b.off) % 36), b.y + Math.sin(t * 2 + b.off) * 0.3, b.z);
    b.g.rotation.y = Math.PI / 2;
    const f = Math.sin(t * 14 + b.off) * 0.6; b.wl.rotation.z = f; b.wr.rotation.z = -f;
  });
}
function clouds(scene, n, seed = 5) {
  const r = rng(seed); const list = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 3; k++) g.add(box(2 + r() * 2, 0.8, 1.5 + r(), 0xffffff, k * 1.2 - 1.2, r() * 0.4, 0));
    g.position.set(-20 + r() * 40, 11 + r() * 3, -25 - r() * 6); scene.add(g); list.push({ g, x: g.position.x });
  }
  return (t) => list.forEach((c) => { c.g.position.x = ((c.x + t * 0.4 + 20) % 40) - 20; });
}

// vecinos que caminan de un lado a otro (con su vibra)
export const VIBES = {
  rana: (c, t) => { const j = Math.abs(Math.sin(t * 5)); c.root.position.y = j * 0.35; c.pose({ armsUp: 0.5 + j * 0.4, walk: t * 8, walkAmt: 0.3 }); },
  diablito: (c, t) => { c.pose({ walk: t * 9, lean: Math.sin(t * 2) * 0.08, tiltHead: Math.sin(t * 3) * 0.15 }); if (c.tail) c.tail.rotation.y = Math.sin(t * 6) * 0.6; },
  tele: (c, t) => { c.pose({ walk: -t * 8 }); if (c.screen) c.screen.material.opacity = (Math.sin(t * 23) > 0.6) ? 0.35 : 0; },
  gatita: (c, t) => { c.root.position.y = Math.abs(Math.sin(t * 7)) * 0.08; c.pose({ walk: t * 9, tiltHead: Math.sin(t * 4) * 0.2 }); },
  azul: (c, t) => { c.pose({ walk: t * 7, look: Math.sin(t * 1.5) * 0.4 }); },
  amarillo: (c, t) => { c.pose({ walk: t * 11, armsUp: 0.15 }); },
  bruja: (c, t) => { c.root.position.y = 0.12 + Math.sin(t * 2) * 0.08; c.pose({ walk: t * 4, walkAmt: 0.2, hold: 0.4 }); if (c.witchTip) c.witchTip.rotation.z = -0.25 + Math.sin(t * 2) * 0.08; },
  alcalde: (c, t) => { c.pose({ walk: t * 6, nod: -0.15, lean: -0.05 }); },
  base: (c, t) => { c.pose({ walk: t * 8 }); },
};
export function walkers(scene, list) {
  const ws = list.map(([name, acc, x0, x1, z, sp, vibe]) => {
    const c = char(name, acc); scene.add(c.root); return { c, x0, x1, z, sp, vibe: VIBES[vibe] || VIBES.base, off: Math.random() * 10 };
  });
  return (t) => ws.forEach((w) => {
    const L = Math.abs(w.x1 - w.x0); const k = ((t + w.off) * w.sp) % (2 * L); const fwd = k < L;
    const x = fwd ? w.x0 + k * Math.sign(w.x1 - w.x0) : w.x1 - (k - L) * Math.sign(w.x1 - w.x0);
    w.c.root.position.x = x; w.c.root.position.z = w.z;
    w.c.root.rotation.y = (fwd ? 1 : -1) * Math.sign(w.x1 - w.x0) * Math.PI / 2;
    w.vibe(w.c, t + w.off);
    if (w.c.root.position.y > 0.4) w.c.root.position.y = 0.4;
  });
}

// ---------- el pueblo completo ----------
export function village(scene, o = {}) {
  ground(scene, 'grass', 90);
  path(scene, 0, -4, 3.2, 70); path(scene, 0, -1, 30, 3);
  const ups = [];
  const hs = [
    [-6, -8, 0.15, 0], [6, -9, -0.15, 1], [-7.5, 1.5, Math.PI / 2.3, 2], [8, 0.5, -Math.PI / 2.2, 3],
    [-12, -10, 0.3, 4], [12, -12, -0.3, 5], [0, -16, 0, 1],
  ];
  hs.forEach(([x, z, r, i]) => { const h = niceHouse(scene, x, z, r, { i, night: o.night, sign: i === 1 ? 'PANADERÍA' : null }); ups.push(h.userData.smoke); });
  tree(scene, -3.8, -12, { seed: 12 }); tree(scene, 3.6, -13.5, { seed: 13 }); tree(scene, 11, -4, { seed: 14 }); tree(scene, -11, -3, { seed: 15 });
  tree(scene, -15, -16, { seed: 16 }); tree(scene, 15, -17, { seed: 17 });
  for (let i = 0; i < 18; i++) flower(scene, -3.2 - (i % 6) * 0.35, -3 - Math.floor(i / 6) * 0.4, [0xff5a7a, 0xffd23a, 0xb070ff, 0xffffff][i % 4]);
  for (let i = 0; i < 18; i++) flower(scene, 2.4 + (i % 6) * 0.35, -3 - Math.floor(i / 6) * 0.4, [0x3ac3ff, 0xff8a3a, 0xff5a7a][i % 3]);
  lamp(scene, -2.2, -6); lamp(scene, 2.2, -6); lamp(scene, -2.2, 3); lamp(scene, 2.2, 3);
  fence(scene, -6, -3, 4.5); fence(scene, 3, 6, 4.5);
  // pozo
  scene.add(box(1.2, 0.7, 1.2, 0x8a8a8a, 4.5, 0.35, -4)); scene.add(box(0.9, 0.05, 0.9, 0x3a6aa0, 4.5, 0.72, -4));
  scene.add(box(0.1, 1.2, 0.1, 0x6b4426, 4.0, 1.3, -4)); scene.add(box(0.1, 1.2, 0.1, 0x6b4426, 5.0, 1.3, -4));
  scene.add(box(1.3, 0.25, 1.3, 0xc0392b, 4.5, 2.0, -4));
  if (!o.night) { ups.push(bunting(scene, -5.5, 5.5, 3.6, -5)); ups.push(birds(scene, 5)); ups.push(clouds(scene, 6)); }
  if (o.walkers !== false) {
    ups.push(walkers(scene, o.walkers || [
      ['rubio', {}, -9, -3, -6.5, 0.9],
      ['nube', {}, 4, 9, -7, 0.7],
      ['gris', { mirror: true }, -8, 8, -11, 1.1],
      ['rosa', { mirror: true }, 9, 3, -12.5, 0.8],
    ]));
  }
  // bosque al fondo, oscuro
  for (let i = 0; i < 10; i++) tree(scene, -20 + i * 4.4, -24 - (i % 2) * 2, { seed: 40 + i, h: 4, pal: ['#1f4f22', '#183f1b', '#245a27'] });
  return (t) => ups.forEach((u) => u(t));
}

// ---------- bosque de noche con luciérnagas y niebla ----------
export function nightForest(scene, o = {}) {
  ground(scene, 'grass', 70);
  const r = rng(o.seed || 9); const trees = [];
  for (let i = 0; i < (o.n || 34); i++) {
    const x = (r() - 0.5) * 24, z = 2 - r() * 26;
    if (Math.abs(x) < 1.8 && z > -12) continue;
    trees.push(tree(scene, x, z, { h: 4 + Math.floor(r() * 3), seed: 60 + i, pal: ['#1d4422', '#163619', '#22502a', '#12301a'], rot: (r() - 0.5) * 0.5 }));
  }
  // luciérnagas
  const flies = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: 0xe8ff7a }));
    scene.add(m); flies.push({ m, x: (r() - 0.5) * 10, y: 0.5 + r() * 2.5, z: 1 - r() * 12, o: r() * 10 });
  }
  // hongos que brillan
  for (let i = 0; i < 12; i++) {
    const x = (r() - 0.5) * 8, z = -r() * 10;
    scene.add(box(0.08, 0.18, 0.08, 0xeeeeee, x, 0.09, z));
    const cap = box(0.24, 0.1, 0.24, [0x56e0ff, 0xb070ff][i % 2], x, 0.22, z); cap.material.emissive = new THREE.Color([0x1a88aa, 0x6630aa][i % 2]); scene.add(cap);
  }
  return (t) => flies.forEach((f) => {
    f.m.position.set(f.x + Math.sin(t * 0.7 + f.o) * 0.6, f.y + Math.sin(t * 1.3 + f.o) * 0.3, f.z + Math.cos(t * 0.5 + f.o) * 0.5);
    f.m.visible = Math.sin(t * 3 + f.o * 5) > -0.3;
  });
}
