// Las tomas del guion "Si nadie te abraza en un año, te vuelves árbol".
// Cada toma: [inicio, fin] en segundos absolutos, build() crea la escena una vez,
// update(lt, d) la anima (lt = segundos desde el inicio de la toma).
import * as THREE from 'three';
import {
  makeChar, ground, path, house, tree, textPlane, sky, cam, camLerp, newCamera,
  hugPair, box, T, ease, seg, lerp, clamp, pixTex,
} from './engine.js';

function village(scene) {
  ground(scene, 'grass');
  path(scene, 0, 0, 3, 60);
  house(scene, -5.5, -6, 0.3); house(scene, 5.5, -7, -0.3);
  house(scene, -7, 3, Math.PI / 2.4); house(scene, 8, 2, -Math.PI / 2.2);
  tree(scene, -3.5, -10); tree(scene, 3, -12, { seed: 12 }); tree(scene, 10, -4, { seed: 13 }); tree(scene, -10, -3, { seed: 14 });
}
function forest(scene, n = 26, faces = true, seed = 1) {
  ground(scene, 'grass');
  let s = seed;
  const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const list = [];
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * 22, z = -2 - r() * 22;
    if (Math.abs(x) < 1.6 && z > -9) continue;
    list.push(tree(scene, x, z, { face: faces && r() < 0.7 ? 'sad' : null, h: 3 + Math.floor(r() * 2), seed: 20 + i, rot: (r() - 0.5) * 0.5 }));
  }
  return list;
}
function room(scene) {
  sky(scene, 'indoor');
  ground(scene, 'planks', 12);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshLambertMaterial({ map: T.planks([12, 6]) }));
  wall.position.set(0, 3, -2.5); scene.add(wall);
  const win = box(1.6, 1.3, 0.05, 0x1b2a55, -1.8, 2.4, -2.45); scene.add(win);
  scene.add(box(1.8, 0.12, 0.1, 0x5a3a1a, -1.8, 1.7, -2.4));
  // escritorio
  scene.add(box(2.2, 0.15, 1.1, 0x7a5030, 1.6, 1.15, -1.6));
  for (const [x, z] of [[0.6, -2.05], [2.6, -2.05], [0.6, -1.15], [2.6, -1.15]]) scene.add(box(0.12, 1.1, 0.12, 0x5a3a1a, x, 0.55, z));
  scene.add(box(0.35, 0.45, 0.05, 0xf0e6c8, 2.3, 1.45, -1.9));
}
function bonsai(scene, x, y, z, s = 1) {
  const g = new THREE.Group();
  g.add(box(0.5, 0.25, 0.5, 0x8c4a2a, 0, 0.125, 0));
  g.add(box(0.08, 0.3, 0.08, 0x5a3a1a, 0, 0.4, 0));
  const faceA = T.bonsaiFace(false), faceB = T.bonsaiFace(true);
  const leafM = new THREE.MeshLambertMaterial({ map: T.leaves(null, 11) });
  const faceM = new THREE.MeshLambertMaterial({ map: faceA });
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.45), [leafM, leafM, leafM, leafM, faceM, leafM]);
  head.position.y = 0.75; g.add(head);
  g.add(box(0.5, 0.04, 0.42, 0x151212, 0, 0.99, 0));
  g.add(box(0.32, 0.26, 0.28, 0x1d1a1a, 0, 1.13, 0));
  g.add(box(0.33, 0.05, 0.29, 0xdff2ea, 0, 1.03, 0));
  g.position.set(x, y, z); g.scale.setScalar(s); scene.add(g);
  g.userData = { faceM, faceA, faceB };
  return g;
}
function wristTex() {
  const t = pixTex(256, 128, () => {});
  t.userData.set = (txt, alpha = 1) => {
    const c = t.userData.canvas, g = c.getContext('2d');
    g.clearRect(0, 0, 256, 128);
    g.globalAlpha = alpha; g.fillStyle = '#ff2a2a'; g.shadowColor = '#ff0000'; g.shadowBlur = 18;
    g.font = 'bold 96px DejaVu Sans'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(txt, 128, 68); g.globalAlpha = 1; t.needsUpdate = true;
  };
  return t;
}
// brazo extendido de frente a cámara con un número brillante en la muñeca
function wristShot(scene) {
  room(scene);
  const p = makeChar('protagonista'); p.root.position.set(0, 0, 0); scene.add(p.root);
  p.pose({ point: 1 }); p.armR.rotation.z = 0.4;
  const t = wristTex();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  plane.position.set(0, -0.4, 0.2);
  p.armR.add(plane);
  return { p, t, plane };
}
const _v = new THREE.Vector3();
function wristCam(o, k = 0) {
  o.plane.getWorldPosition(_v);
  o.camera.position.set(_v.x + 0.25, _v.y + 0.75 - k * 0.15, _v.z + 0.55 - k * 0.15);
  o.camera.lookAt(_v.x, _v.y, _v.z);
}

export const SHOTS = [];
const shot = (t0, t1, build, update, overlay) => SHOTS.push({ t0, t1, build, update, overlay });

// 0:00–0:03 Gancho: el cartel y el señor que se vuelve árbol
shot(0, 3, (s) => {
  sky(s, 'day'); village(s);
  const sign = textPlane('365 DÍAS\nSIN ABRAZO\n= ÁRBOL', 3.2, 2.2, '#f4e3b5', '#5a1a1a', 'bold 90px DejaVu Sans');
  sign.position.set(0, 3.3, -1.2); s.add(sign);
  s.add(box(0.15, 2.4, 0.15, 0x5a3a1a, -1.2, 1.2, -1.25), box(0.15, 2.4, 0.15, 0x5a3a1a, 1.2, 1.2, -1.25));
  const v = makeChar('aldeano2'); v.root.position.set(1.0, 0, 0.3); v.root.rotation.y = -0.3; s.add(v.root);
  const trunk = box(0.55, 1, 0.55, 0x5c3f24, 1.0, 0, 0.3); s.add(trunk);
  const leaves = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, 1.4), new THREE.MeshLambertMaterial({ map: T.leaves() }));
  leaves.position.set(1.0, 2.2, 0.3); s.add(leaves);
  return { v, trunk, leaves };
}, (o, lt) => {
  const k = ease(seg(lt, 0.9, 2.6));
  o.trunk.scale.y = Math.max(0.001, k * 1.6); o.trunk.position.y = 0.8 * k;
  o.leaves.scale.setScalar(Math.max(0.001, k)); o.leaves.position.y = 2.0 + 0.4 * k;
  o.v.pose({ armsUp: 0.6 * k, shake: lt > 0.9 ? lt : 0, nod: -0.2 });
  camLerp(o.camera, [0, 3, 14], [0.1, 2.4, 6.6], [0, 2.4, 0], [0.1, 2.3, 0], seg(lt, 0, 0.7));
});

// 0:03–0:15 Montaje: todos se abrazan
shot(3, 5.2, (s) => {
  sky(s, 'day'); village(s); house(s, 0, -4, 0, 5, 3, 4, 'PANADERÍA');
  const a = makeChar('aldeano1'), b = makeChar('aldeano3'), c = makeChar('vecina'), d = makeChar('nino');
  s.add(a.root, b.root, c.root, d.root);
  c.root.position.set(-1.6, 0, 0.4); d.root.position.set(1.7, 0, 0.6); c.root.rotation.y = 0.5; d.root.rotation.y = -0.5;
  return { a, b, c, d };
}, (o, lt) => {
  hugPair(o.a, o.b, 0, 0.2, lt, 0.1, 1.0);
  o.c.pose({ hug: 0.3 }); o.d.pose({ look: Math.sin(lt * 3) * 0.3 });
  camLerp(o.camera, [0.5, 2.0, 5.5], [0.2, 1.8, 4.4], [0, 1.5, 0], [0, 1.4, 0], seg(lt, 0, 2.2));
});
shot(5.2, 6.8, (s) => {
  sky(s, 'day'); village(s);
  for (let i = 0; i < 6; i++) { const m = box(0.5, 0.02, 2.4, 0xffffff, -1.5 + i * 0.6, 0.02, 0.5); s.add(m); }
  s.add(box(0.15, 3, 0.15, 0x333333, 2, 1.5, -0.8), box(0.5, 1.3, 0.4, 0x222222, 2, 3.2, -0.8));
  s.add(box(0.3, 0.3, 0.05, 0xff2020, 2, 3.6, -0.58), box(0.3, 0.3, 0.05, 0x553300, 2, 3.2, -0.58), box(0.3, 0.3, 0.05, 0x114411, 2, 2.8, -0.58));
  const a = makeChar('mama'), b = makeChar('aldeano2'); s.add(a.root, b.root);
  return { a, b };
}, (o, lt) => {
  hugPair(o.a, o.b, 0, 0.5, lt, 0, 0.8);
  camLerp(o.camera, [-1.5, 1.6, 4.5], [-1.0, 1.5, 3.8], [0.3, 1.4, 0], [0.2, 1.4, 0], seg(lt, 0, 1.6));
});
shot(6.8, 8.4, (s) => {
  sky(s, 'night'); s.background = new THREE.Color(0x5d6270); s.fog = new THREE.Fog(0x5d6270, 8, 30);
  ground(s, 'grass'); tree(s, -3, -4); tree(s, 3.5, -5, { seed: 30 });
  s.add(box(0.9, 0.5, 2.1, 0x4a2c16, 0, 0.25, -1.4), box(0.95, 0.06, 2.15, 0x6b4426, 0, 0.53, -1.4));
  s.add(box(0.35, 0.7, 0.35, 0x8a8a8a, 0, 0.35, -2.8));
  const a = makeChar('luto'), b = makeChar('senora'); s.add(a.root, b.root);
  return { a, b };
}, (o, lt) => {
  hugPair(o.a, o.b, 0, 0.4, lt, 0, 0.7);
  o.a.head.rotation.x = 0.3; o.b.head.rotation.x = 0.3;
  camLerp(o.camera, [2.2, 1.8, 4.2], [1.8, 1.7, 3.6], [0, 1.2, -0.3], [0, 1.2, -0.3], seg(lt, 0, 1.6));
});
shot(8.4, 11.2, (s) => {
  sky(s, 'day'); village(s);
  const a = makeChar('ladron'), b = makeChar('senora'); s.add(a.root, b.root);
  const bag = box(0.3, 0.3, 0.12, 0xc23a6b); s.add(bag);
  return { a, b, bag };
}, (o, lt) => {
  hugPair(o.a, o.b, 0, 0.3, lt, 0, 0.9);
  // el ladrón se lleva la bolsa mientras abraza
  const k = ease(seg(lt, 1.4, 2.4));
  const pb = new THREE.Vector3(lerp(0.45, -0.65, k), lerp(0.85, 1.0, k), lerp(0.55, 0.25, k));
  o.bag.position.copy(pb);
  if (lt > 2.3) { o.a.root.position.x -= (lt - 2.3) * 2.5; o.a.pose({ walk: lt * 14, hug: 0 }); o.a.root.rotation.y = -Math.PI / 2; o.bag.position.x -= (lt - 2.3) * 2.5; }
  camLerp(o.camera, [0.8, 1.7, 4.6], [0.3, 1.6, 3.9], [0, 1.3, 0], [0, 1.3, 0], seg(lt, 0, 2.8));
});
shot(11.2, 15, (s) => {
  sky(s, 'day'); ground(s, 'grass'); tree(s, -3, -3); tree(s, 2.5, -4, { seed: 31 }); tree(s, 0, -8, { seed: 32 });
  const a = makeChar('vecino'), b = makeChar('oso', { ears: true, scale: 1.35 }); s.add(a.root, b.root);
  return { a, b };
}, (o, lt) => {
  const k = ease(seg(lt, 0.2, 1.2)), hug = ease(seg(lt, 0.8, 1.4));
  o.a.root.position.set(0, 0, lerp(1.8, 0.45, k)); o.a.root.rotation.y = Math.PI;
  o.b.root.position.set(0, 0, 0); o.b.root.rotation.y = 0;
  o.a.pose({ walk: k < 1 ? lt * 10 : 0, walkAmt: 1 - k, hug });
  o.b.pose({ hug: hug * 0.8, nod: -0.1 });
  if (lt > 2.2) { o.b.tilt.position.x = Math.sin(lt * 70) * 0.03; o.b.head.rotation.y = Math.sin(lt * 50) * 0.1; }
  if (lt < 2.2) camLerp(o.camera, [0.9, 2.0, 5.6], [0.7, 2.0, 4.8], [0, 1.6, 0], [0, 1.7, 0], seg(lt, 0, 2.2));
  else camLerp(o.camera, [0.9, 2.6, 2.6], [0.8, 2.65, 2.2], [0, 2.4, 0], [0, 2.45, 0], seg(lt, 2.2, 3.8));
});

// 0:15–0:22 El bosque de los que nadie abrazó
shot(15, 22, (s) => {
  sky(s, 'night'); const trees = forest(s, 30, true, 7);
  return { trees };
}, (o, lt) => {
  o.trees.forEach((t, i) => { t.rotation.z = Math.sin(lt * 1.3 + i) * 0.015; if (lt > 5.4) t.rotation.z += Math.sin(lt * 40 + i) * 0.01; });
  camLerp(o.camera, [-6, 2.6, 4], [5, 2.2, 1], [-4, 2.2, -6], [4, 2.0, -7], seg(lt, 0, 7));
});

// 0:22–0:30 La mudanza: no abrazo ni a mi mamá
shot(22, 30, (s) => {
  sky(s, 'day'); village(s); house(s, 0, -5, 0, 5, 3, 4);
  const truck = new THREE.Group();
  truck.add(box(3.2, 1.9, 1.7, 0xe8e2d0, 0, 1.35, 0), box(1.2, 1.3, 1.7, 0x3b6fd1, 2.2, 1.05, 0), box(0.05, 0.6, 1.3, 0xa9d8ff, 2.81, 1.4, 0));
  for (const [x, z] of [[-1, 0.86], [1.9, 0.86], [-1, -0.86], [1.9, -0.86]]) truck.add(box(0.6, 0.6, 0.15, 0x1a1a1a, x, 0.3, z));
  s.add(truck);
  const p = makeChar('protagonista'), m = makeChar('mama'); s.add(p.root, m.root);
  return { truck, p, m };
}, (o, lt) => {
  o.truck.position.set(lerp(14, 1.5, ease(seg(lt, 0, 3))), 0, -1.6);
  const out = lt > 3.2;
  o.p.root.visible = o.m.root.visible = out;
  o.p.root.position.set(-0.6, 0, 0.4); o.m.root.position.set(1.4, 0, 0.6);
  o.p.root.rotation.y = 0.5; o.m.root.rotation.y = -1.2;
  o.p.pose({ look: -0.3 }); o.m.pose({ hug: ease(seg(lt, 4.6, 5.2)) });
  if (lt > 5.2) { const k = ease(seg(lt, 5.2, 6.0)); o.m.root.position.x = lerp(1.4, 0.0, k); o.m.pose({ hug: 1, walk: lt * 10, walkAmt: 1 - k }); }
  if (lt > 5.5) { const k = ease(seg(lt, 5.5, 5.9)); o.p.root.position.z = lerp(0.4, 1.4, k); o.p.root.position.x = lerp(-0.6, -0.9, k); }
  if (lt > 6.3) { o.m.pose({ hug: 1, nod: 0.3 }); o.m.tilt.rotation.z = Math.sin(lt * 3) * 0.05; }
  if (lt < 3.2) camLerp(o.camera, [-2, 2.5, 8], [-1, 2.3, 7], [3, 1.4, -1], [1.5, 1.4, -1], seg(lt, 0, 3.2));
  else camLerp(o.camera, [0.4, 1.9, 5.6], [0.3, 1.7, 4.8], [0.4, 1.2, 0.3], [0.2, 1.2, 0.6], seg(lt, 3.2, 8));
});

// 0:30–0:40 Reacciones del pueblo
shot(30, 33.3, (s) => {
  sky(s, 'day'); village(s);
  const p = makeChar('protagonista'), v = makeChar('vecino'); s.add(p.root, v.root);
  const cup = new THREE.Group(); cup.add(box(0.14, 0.18, 0.14, 0xf4f4f4), box(0.12, 0.02, 0.12, 0x4a2a12, 0, 0.09, 0)); s.add(cup);
  return { p, v, cup };
}, (o, lt) => {
  o.p.root.position.set(-0.55, 0, 0); o.p.root.rotation.y = Math.PI / 2;
  o.v.root.position.set(0.55, 0, 0); o.v.root.rotation.y = -Math.PI / 2;
  const hs = ease(seg(lt, 0.3, 0.9));
  o.p.pose({ point: hs * 0.6 }); o.v.pose({ holdL: 1, nod: lt > 1.1 ? -0.25 : 0 });
  const fall = seg(lt, 1.2, 1.9);
  o.cup.position.set(0.25, lerp(1.15, 0.1, fall * fall), 0.28 + fall * 0.2);
  o.cup.rotation.z = fall * 2.4;
  camLerp(o.camera, [0, 1.6, 3.4], [0.3, 1.4, 2.6], [0, 1.3, 0], [0.2, 1.0, 0.2], seg(lt, 0, 3.3));
});
shot(33.3, 36.3, (s) => {
  sky(s, 'day'); village(s);
  const lady = makeChar('senora'); s.add(lady.root);
  const cat = new THREE.Group();
  cat.add(box(0.5, 0.3, 0.25, 0xe08a2a, 0, 0.15, 0), box(0.25, 0.25, 0.25, 0xe08a2a, 0.3, 0.32, 0));
  cat.add(box(0.06, 0.08, 0.06, 0xe08a2a, 0.26, 0.48, 0.07), box(0.06, 0.08, 0.06, 0xe08a2a, 0.26, 0.48, -0.07), box(0.32, 0.06, 0.06, 0xe08a2a, -0.35, 0.35, 0));
  cat.add(box(0.03, 0.04, 0.03, 0x111111, 0.43, 0.35, 0.06), box(0.03, 0.04, 0.03, 0x111111, 0.43, 0.35, -0.06));
  cat.position.set(0, 0, -1.0); cat.rotation.y = -Math.PI / 2; s.add(cat);
  return { lady, cat };
}, (o, lt) => {
  o.lady.root.position.set(0, 0, 0);
  const f = ease(seg(lt, 0.7, 1.4));
  o.lady.pose({ faint: f, armsUp: 0.4 * f, nod: -0.3 * f });
  o.cat.scale.y = lt > 1.35 ? 0.4 : 1;
  camLerp(o.camera, [1.8, 1.8, 3.2], [2.0, 1.3, 2.4], [0, 1.1, -0.3], [0, 0.4, -0.7], seg(lt, 0, 2.4));
});
shot(36.3, 40, (s) => {
  sky(s, 'day'); village(s);
  const n = makeChar('nino'), p = makeChar('protagonista'); s.add(n.root, p.root);
  return { n, p };
}, (o, lt) => {
  o.n.root.position.set(0, 0, 0); o.n.root.rotation.y = 0.35;
  o.p.root.position.set(-1.8, 0, -2.6); o.p.root.rotation.y = 0.4;
  const yell = lt > 1.4;
  o.n.pose({ point: yell ? 1 : 0, armsUp: 0, nod: yell ? -0.25 : 0, shake: yell ? lt : 0 });
  o.n.armR.rotation.y = 0.5;
  o.n.armL.rotation.x = yell ? -2.6 : 0;
  camLerp(o.camera, [0.2, 1.9, 2.8], [0.1, 1.85, 1.7], [0, 1.75, 0], [0, 1.75, 0], seg(lt, 0, 1.6));
});

// 0:40–0:50 El número y las hojas secas
shot(40, 44, (s) => {
  const o = wristShot(s); o.t.userData.set('364'); return o;
}, (o, lt) => {
  wristCam(o, ease(seg(lt, 0, 4)));
});
shot(44, 47, (s) => {
  sky(s, 'day'); ground(s, 'grass'); house(s, 0, -2, 0, 5, 3, 4);
  const leaves = []; const m = new THREE.MeshLambertMaterial({ map: T.dryLeaf() });
  for (let i = 0; i < 16; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.22), m); l.position.set((i % 4 - 1.5) * 0.25 + (i * 0.37 % 0.2), 0.03 + Math.floor(i / 8) * 0.05, 0.4 + Math.floor(i / 4) % 2 * 0.25); l.rotation.y = i; s.add(l); leaves.push(l); }
  return { leaves };
}, (o, lt) => {
  o.leaves.forEach((l, i) => { const k = seg(lt, 0.2 + i * 0.08, 0.6 + i * 0.08); l.visible = k > 0; l.position.y = (k < 1 ? lerp(1.5, 0.03, k) : 0.03) + Math.floor(i / 8) * 0.05; });
  camLerp(o.camera, [0.4, 1.6, 4.2], [0.2, 1.0, 2.6], [0, 0.8, 0], [0, 0.3, 0.4], seg(lt, 0, 3));
});
shot(47, 50, (s) => {
  room(s);
  const p = makeChar('protagonista'); p.root.position.set(-1.6, 0, -1.4); p.root.rotation.y = Math.PI; s.add(p.root);
  bonsai(s, 2.0, 1.22, -1.7, 0.9);
  return { p };
}, (o, lt) => {
  o.p.pose({ nod: 0.1 });
  camLerp(o.camera, [0.4, 2.0, 3.6], [0.2, 1.9, 3.1], [-0.4, 1.4, -1.6], [-0.2, 1.4, -1.6], seg(lt, 0, 3));
});

// 0:50–0:58 Cuenta regresiva y la ramita
shot(50, 55, (s) => wristShot(s), (o, lt) => {
  const n = lt < 1.6 ? '200' : lt < 3.2 ? '90' : '12';
  if (o._n !== n) { o.t.userData.set(n); o._n = n; }
  o.p.armR.rotation.z = 0.4 + Math.sin(lt * 30) * (lt > 3.2 ? 0.02 : 0);
  wristCam(o, 0.5 + lt * 0.1);
});
shot(55, 58, (s) => {
  room(s);
  const p = makeChar('protagonista'); p.root.position.set(0, 0, 0); s.add(p.root);
  const twig = new THREE.Group();
  twig.add(box(0.05, 0.3, 0.05, 0x6b4a2b, 0, 0.15, 0), box(0.16, 0.12, 0.16, 0x4fa63a, 0.0, 0.33, 0), box(0.1, 0.04, 0.04, 0x6b4a2b, 0.06, 0.2, 0));
  twig.position.set(-0.14, -0.38, 0); twig.rotation.z = Math.PI / 2; p.armR.add(twig);
  return { p, twig };
}, (o, lt) => {
  o.p.pose({ nod: 0.35, look: -0.7 }); o.p.armR.rotation.set(0, 0, -1.35);
  o.twig.scale.setScalar(Math.max(0.001, ease(seg(lt, 0.5, 1.7))));
  camLerp(o.camera, [-0.2, 1.6, 3.0], [-0.45, 1.5, 2.2], [-0.5, 1.4, 0], [-0.6, 1.45, 0], seg(lt, 0, 3));
});

// 0:58–1:08 El alcalde lo culpa
function plaza(s) {
  sky(s, 'day'); village(s);
  const fountain = new THREE.Group(); fountain.add(box(2.2, 0.5, 2.2, 0x8d8d8d, 0, 0.25, 0), box(1.9, 0.1, 1.9, 0x4aa0e0, 0, 0.5, 0), box(0.3, 1.2, 0.3, 0x8d8d8d, 0, 0.6, 0));
  fountain.position.set(0, 0, -5); s.add(fountain);
  const crowd = ['aldeano1', 'aldeano2', 'aldeano3', 'senora', 'vecino', 'nino', 'mama', 'vecina'].map((n, i) => {
    const c = makeChar(n); c.root.position.set(-2.4 + i * 0.7, 0, -2.2 - (i % 2) * 0.7); c.root.rotation.y = 0; s.add(c.root); return c;
  });
  const al = makeChar('alcalde', { tophat: true }); al.root.position.set(0, 0, -0.8); s.add(al.root);
  const p = makeChar('protagonista'); p.root.position.set(0.3, 0, 2.2); p.root.rotation.y = Math.PI; s.add(p.root);
  return { crowd, al, p };
}
shot(58, 62, plaza, (o, lt) => {
  o.al.pose({ point: ease(seg(lt, 0.3, 0.9)), nod: 0.05 });
  o.crowd.forEach((c, i) => c.pose({ look: Math.sin(lt * 2 + i) * 0.2, nod: 0.1 }));
  camLerp(o.camera, [1.3, 2.1, 4.4], [1.0, 2.0, 3.9], [0, 1.6, -0.8], [0, 1.7, -0.8], seg(lt, 0, 4));
});
shot(62, 66, plaza, (o, lt) => {
  o.al.pose({ point: 1, nod: Math.sin(lt * 6) * 0.06, shake: lt > 2 ? lt : 0 });
  o.crowd.forEach((c, i) => c.pose({ nod: 0.15 }));
  camLerp(o.camera, [0.15, 2.05, 1.6], [0.1, 2.05, 1.1], [0, 1.95, -0.8], [0, 1.95, -0.8], seg(lt, 0, 4));
});
shot(66, 68, plaza, (o, lt) => {
  o.al.pose({ point: 1 }); o.crowd.forEach((c) => c.pose({ point: 0.8 }));
  o.p.pose({ nod: 0.4 });
  camLerp(o.camera, [0, 5.5, 7], [0, 6.5, 8], [0, 0.8, 0], [0, 0.8, 0], seg(lt, 0, 2));
});

// 1:08–1:22 Entra al bosque, el árbol viejo
shot(68, 72, (s) => {
  sky(s, 'night'); const trees = forest(s, 28, true, 11);
  const p = makeChar('protagonista'); p.root.rotation.y = Math.PI; s.add(p.root);
  return { trees, p };
}, (o, lt) => {
  o.p.root.position.set(0, 0, lerp(3, -1.5, lt / 4)); o.p.pose({ walk: lt * 9, look: Math.sin(lt * 1.5) * 0.5 });
  cam(o.camera, [0.6, 2.0, o.p.root.position.z + 3.2], [0, 1.6, o.p.root.position.z - 3]);
});
function oldTreeScene(s) {
  sky(s, 'night'); forest(s, 18, true, 21);
  const old = tree(s, 0, -1, { face: 'old', h: 4, seed: 40, pal: ['#2f6a3a', '#3e7a46', '#2a5530', '#4a8a50'] });
  const p = makeChar('protagonista'); p.root.position.set(-0.7, 0, 1.0); p.root.rotation.y = Math.PI; s.add(p.root);
  const ab = makeChar('abuelo'); ab.root.position.set(0, 0, -0.9); ab.root.visible = false; s.add(ab.root);
  return { old, p, ab };
}
shot(72, 76, oldTreeScene, (o, lt) => {
  o.p.pose({ nod: -0.2 });
  o.old.rotation.z = Math.sin(lt * 2) * 0.01;
  camLerp(o.camera, [0.4, 1.9, 4.2], [0.25, 1.6, 1.1], [0, 1.6, -1], [0, 1.5, -1], seg(lt, 0, 4));
});
shot(76, 79, oldTreeScene, (o, lt) => {
  const k = ease(seg(lt, 0.2, 1.2));
  o.p.root.position.z = lerp(1.0, -0.05, k); o.p.root.position.x = lerp(-0.7, 0, k); o.p.pose({ walk: k < 1 ? lt * 9 : 0, walkAmt: 1 - k, hug: ease(seg(lt, 0.8, 1.4)) });
  camLerp(o.camera, [2.4, 1.8, 2.4], [2.0, 1.7, 1.9], [0, 1.3, -0.3], [0, 1.3, -0.3], seg(lt, 0, 3));
});
shot(79, 82, oldTreeScene, (o, lt) => {
  const swap = lt > 0.9;
  o.old.visible = !swap; o.ab.root.visible = swap;
  o.p.root.position.set(0, 0, -0.05 + (swap ? 0.5 : 0)); o.p.pose({ hug: swap ? 0.6 : 1 });
  o.ab.root.rotation.y = 0; o.ab.pose({ armsUp: swap ? ease(seg(lt, 1.2, 1.8)) * 0.7 : 0 });
  camLerp(o.camera, [1.6, 1.7, 3.0], [1.2, 1.6, 2.5], [0, 1.3, -0.5], [0, 1.3, -0.5], seg(lt, 0, 3));
}, (g, lt) => { const a = clamp(1 - Math.abs(lt - 0.9) / 0.5); if (a > 0) { g.fillStyle = `rgba(255,255,240,${a})`; g.fillRect(0, 0, 720, 1280); } });

// 1:22–1:38 El giro: solo tenían frío; el alcalde cobraba los abrazos
shot(82, 87, (s) => {
  sky(s, 'night'); const trees = forest(s, 26, true, 31);
  const snow = []; const m = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < 160; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), m); f.position.set((i * 7.3 % 16) - 8, (i * 3.7) % 9, -1 - (i * 5.1 % 16)); s.add(f); snow.push(f); }
  return { trees, snow };
}, (o, lt) => {
  o.trees.forEach((t, i) => { t.rotation.z = Math.sin(lt * 45 + i) * 0.015; });
  o.snow.forEach((f, i) => { f.position.y = ((i * 3.7) - lt * 1.2) % 9; if (f.position.y < 0) f.position.y += 9; });
  camLerp(o.camera, [0, 2.2, 5], [0, 2.0, 3.5], [0, 2, -5], [0, 2.1, -5], seg(lt, 0, 5));
});
shot(87, 91, (s) => {
  sky(s, 'night'); ground(s, 'grass'); house(s, 0, -2, 0, 5, 3, 4);
  const t = tree(s, 3.4, -0.6, { face: 'sad', h: 3, seed: 50, rot: -0.5 });
  const leaves = []; const m = new THREE.MeshLambertMaterial({ map: T.dryLeaf() });
  for (let i = 0; i < 10; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.22), m); s.add(l); leaves.push(l); }
  return { t, leaves };
}, (o, lt) => {
  o.leaves.forEach((l, i) => {
    const k = seg(lt, 0.3 + i * 0.25, 1.6 + i * 0.25); l.visible = k > 0;
    l.position.set(lerp(2.6, -0.2 + (i % 4) * 0.2, k), lerp(3.6, 0.03, k) + Math.sin(k * 9) * 0.2 * (1 - k), lerp(-0.3, 0.5 + (i % 2) * 0.25, k)); l.rotation.y = k * 6 + i;
  });
  o.t.rotation.z = Math.sin(lt * 3) * 0.03 - 0.03;
  camLerp(o.camera, [1.4, 2.0, 5.2], [1.2, 1.8, 4.4], [1.4, 1.3, 0], [1.2, 1.2, 0], seg(lt, 0, 4));
});
shot(91, 98, (s) => {
  sky(s, 'sepia'); village(s);
  const booth = new THREE.Group();
  booth.add(box(2.4, 1.1, 0.8, 0x8a5a32, 0, 0.55, 0), box(0.12, 2.4, 0.12, 0x5a3a1a, -1.1, 1.2, -0.3), box(0.12, 2.4, 0.12, 0x5a3a1a, 1.1, 1.2, -0.3));
  const sign = textPlane('ABRAZOS\n$10', 2.4, 1.1, '#f4e3b5', '#8a1a1a', 'bold 110px DejaVu Sans'); sign.position.set(0, 2.85, -0.3); booth.add(sign);
  booth.position.set(0, 0, -0.4); s.add(booth);
  const al = makeChar('alcalde', { tophat: true }); al.root.position.set(0, 0, -1.2); s.add(al.root);
  const v = makeChar('aldeano3'); v.root.position.set(0.6, 0, 1.2); v.root.rotation.y = Math.PI; s.add(v.root);
  const coins = []; const cm = new THREE.MeshLambertMaterial({ color: 0xf2c230, emissive: 0x442200 });
  for (let i = 0; i < 12; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 10), cm); s.add(c); coins.push(c); }
  return { al, v, coins };
}, (o, lt) => {
  o.al.pose({ hold: 0.6 + Math.sin(lt * 4) * 0.2, holdL: 0.6 - Math.sin(lt * 4) * 0.2, nod: Math.sin(lt * 3) * 0.05 });
  o.coins.forEach((c, i) => { const ph = (lt * 1.6 + i / 12) % 1; c.position.set(-0.8 + (i % 6) * 0.3, 1.15 + Math.abs(Math.sin(ph * Math.PI)) * 0.8, 0.1); c.rotation.x = ph * 6; });
  const leave = lt > 4.2;
  o.v.root.rotation.y = leave ? 0 : Math.PI; o.v.root.position.z = leave ? 1.2 + (lt - 4.2) * 1.4 : 1.2;
  o.v.pose({ walk: leave ? lt * 9 : 0, nod: 0.35 });
  if (lt < 4.2) camLerp(o.camera, [0, 2.4, 4.6], [0, 2.3, 3.6], [0, 2.0, -0.6], [0, 2.0, -0.6], seg(lt, 0, 4.2));
  else camLerp(o.camera, [2.6, 1.8, 3.2], [2.2, 1.8, 3.0], [0.4, 1.4, 1.5], [0.4, 1.4, 2.5], seg(lt, 4.2, 7));
}, (g) => { g.fillStyle = 'rgba(120,80,30,0.18)'; g.fillRect(0, 0, 720, 1280); });

// 1:38–1:48 Abrazan el bosque entero; Lía
function warmForest(s) {
  sky(s, 'warm'); const trees = forest(s, 22, true, 41);
  const pairs = [];
  const names = ['aldeano1', 'aldeano2', 'mama', 'vecino', 'nino', 'senora'];
  trees.slice(0, 6).forEach((t, i) => {
    const c = makeChar(names[i]); const p = t.position;
    c.root.position.set(p.x, 0, p.z + 0.85); c.root.rotation.y = Math.PI; s.add(c.root); pairs.push({ t, c });
  });
  return { trees, pairs };
}
shot(98, 103, (s) => {
  const o = warmForest(s);
  o.lia = makeChar('lia'); o.ab = makeChar('abuelo'); s.add(o.lia.root, o.ab.root);
  return o;
}, (o, lt) => {
  o.pairs.forEach(({ t, c }, i) => { c.pose({ hug: 1 }); const k = lt > 1 + i * 0.4; t.visible = !k; if (k) { c.pose({ hug: 0.6, armsUp: 0.3 }); } });
  hugPair(o.lia, o.ab, 0, 2.5, lt, 0, 2.6);
  if (lt < 2.5) camLerp(o.camera, [0, 4.5, 9], [0, 3.5, 7.5], [0, 1, -5], [0, 1, -3], seg(lt, 0, 2.5));
  else camLerp(o.camera, [1.6, 1.7, 4.6], [1.2, 1.65, 4.1], [0, 1.4, 2.5], [0, 1.4, 2.5], seg(lt, 2.5, 5));
});
shot(103, 106.5, (s) => {
  const o = warmForest(s);
  o.lia = makeChar('lia'); o.p = makeChar('protagonista'); s.add(o.lia.root, o.p.root);
  return o;
}, (o, lt) => {
  o.pairs.forEach(({ t, c }) => { t.visible = false; c.pose({ armsUp: 0.3 }); });
  hugPair(o.lia, o.p, 0, 2.5, lt, 0.2, 1.4, 1.2);
  camLerp(o.camera, [-1.8, 1.9, 5.6], [-1.3, 1.8, 5.0], [0, 1.3, 2.5], [0, 1.35, 2.5], seg(lt, 0, 3.5));
});
shot(106.5, 108, (s) => { const o = wristShot(s); o.t.userData.set('364'); return o; }, (o, lt) => {
  if (o._k !== Math.round(lt * 12)) { o._k = Math.round(lt * 12); o.t.userData.set('1', 1 - seg(lt, 0.2, 1.2)); }
  wristCam(o, 1);
});

// 1:48–2:00 El alcalde es el bonsái + CTA en bucle
shot(108, 115, (s) => {
  room(s);
  const p = makeChar('protagonista'); p.root.position.set(0.5, 0, -0.6); p.root.rotation.y = Math.PI * 0.85; s.add(p.root);
  const b = bonsai(s, 2.0, 1.22, -1.7, 0.9);
  return { p, b };
}, (o, lt) => {
  o.p.pose({ nod: 0.25, look: 0.2 });
  if (lt < 3.5) camLerp(o.camera, [1.0, 2.2, 2.2], [1.2, 2.0, 1.4], [0.6, 1.6, -1.2], [1.6, 1.8, -1.6], seg(lt, 0, 3.5));
  else camLerp(o.camera, [1.6, 1.9, 0.4], [1.9, 1.8, -0.2], [2.0, 1.7, -1.7], [2.0, 1.7, -1.7], seg(lt, 3.5, 7));
});
shot(115, 120, (s) => {
  room(s); const b = bonsai(s, 2.0, 1.22, -1.7, 0.9); return { b };
}, (o, lt) => {
  const wink = lt > 1.2 && lt < 1.8;
  o.b.userData.faceM.map = wink ? o.b.userData.faceB : o.b.userData.faceA;
  cam(o.camera, [1.95, 1.8, -0.25 - lt * 0.05], [2.0, 1.75, -1.7]);
});
