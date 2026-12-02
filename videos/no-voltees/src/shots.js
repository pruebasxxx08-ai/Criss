// Tomas de "SI ESCUCHAS TU NOMBRE EN EL BOSQUE, NO VOLTEES!!!"
// Cada toma: shot(inicio, fin, build, update, overlay, post) en segundos del guion (ver subs.js).
// post(lt) devuelve { shake, zoom, roll } para la sacudida y el zoom de golpe.
import * as THREE from 'three';
import { box, T, ease, seg, lerp, clamp, sky, camLerp, cam, textPlane, pixTex, tree, ground, W, H, S } from './engine.js';
import { char, makeGhost, makeDog, makeTruck, village, nightForest, puffs, niceHouse } from './world.js';
import * as fx from './fx.js';

export const SHOTS = [];
const shot = (t0, t1, build, update, overlay, post) => SHOTS.push({ t0, t1, build, update, overlay, post });

// ---------- reparto ----------
const MEL = () => char('melisa', { longHair: '#16121a' });
const PRIMO = () => char('primo');
const RANA = (mirror) => char('rana', { frogEyes: true, mirror });
const DIAB = () => char('diablito', { horns: true, tail: '#a3192a' });
const TELE = () => char('tele', { antennas: true });
const GATA = (mirror) => char('gatita', { catEars: '#f2a7c0', mirror });
const AZUL = (mirror) => char('azul', { catEars: '#7c9be0', mirror });
const AMA = () => char('amarillo', { cap: '#e8b830' });
const BRUJA = () => char('bruja', { witch: true });
const ALC = (mirror) => char('alcalde', { fedora: true, mirror });
const put = (s, c, x, z, ry = 0) => { c.root.position.set(x, 0, z); c.root.rotation.y = ry; s.add(c.root); return c; };
const punch = (lt, t0, a = 0.12, d = 0.35) => { const k = (lt - t0) / d; return k < 0 || k > 1 ? 0 : a * (1 - k) * (1 - k); };
const shakeAt = (lt, t0, a = 16, d = 0.5) => { const k = (lt - t0) / d; return k < 0 || k > 1 ? 0 : a * (1 - k); };

// estallido de humo (para cuando el bosque se lleva a alguien)
function burst(scene, x, y, z, color = 0xe8e0ff, n = 14) {
  const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g); const parts = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshLambertMaterial({ color, emissive: 0x403850, transparent: true }));
    const a = i / n * Math.PI * 2; parts.push({ m, dx: Math.cos(a), dy: 0.4 + (i % 3) * 0.35, dz: Math.sin(a) * 0.6 }); g.add(m);
  }
  return (t) => { g.visible = t > 0 && t < 1.3; const k = 1 - Math.pow(1 - Math.min(1, t / 1.3), 2);
    parts.forEach((p) => { p.m.position.set(p.dx * k * 1.4, p.dy * k * 1.6, p.dz * k); p.m.scale.setScalar(0.6 + k * 1.4); p.m.material.opacity = 0.85 * (1 - k); }); };
}
function lantern(scene, color = 0xffc870, power = 6) {
  const g = new THREE.Group();
  g.add(box(0.05, 0.25, 0.05, 0x333333, 0, 0.15, 0));
  const l = box(0.2, 0.26, 0.2, 0xffe0a0, 0, -0.05, 0); l.material.emissive = new THREE.Color(color); g.add(l);
  const p = new THREE.PointLight(color, power, 7); p.position.y = -0.05; g.add(p);
  return g;
}
function lampPost(scene, x, z) {
  scene.add(box(0.16, 2.6, 0.16, 0x2a2a2e, x, 1.3, z));
  const l = box(0.42, 0.45, 0.42, 0xfff0b0, x, 2.75, z); l.material.emissive = new THREE.Color(0xffcc55); scene.add(l);
}
function bush(scene, x, z, s = 1) {
  const g = new THREE.Group(); const m = new THREE.MeshLambertMaterial({ map: T.leaves(null, 21) });
  for (const [dx, dy, dz, w] of [[0, 0.55, 0, 1.4], [-0.5, 0.45, 0.2, 0.9], [0.55, 0.5, -0.1, 1], [0, 1.0, 0, 0.9]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, w * 0.8, w), m); b.position.set(dx, dy, dz); g.add(b);
  }
  g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g); return g;
}
function mirrorProp(scene, x, z) {
  const g = new THREE.Group();
  g.add(box(0.5, 0.06, 0.36, 0x5a3a20)); const gl = box(0.42, 0.07, 0.28, 0xbfe6ff); gl.material.emissive = new THREE.Color(0x335566); g.add(gl);
  g.add(box(0.06, 0.05, 0.5, 0x8a8a90, 0.05, 0, 0.42));
  g.position.set(x, 0.04, z); g.rotation.y = 0.5; scene.add(g); return g;
}
function fallingLeaves(scene, n = 14, area = 5) {
  const list = []; const m = new THREE.MeshLambertMaterial({ map: T.dryLeaf(), side: THREE.DoubleSide });
  for (let i = 0; i < n; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), m); scene.add(l); list.push({ l, x: (Math.random() - 0.5) * area, z: (Math.random() - 0.5) * area - 1, o: Math.random() * 5 }); }
  return (t) => list.forEach((p) => { const k = ((t * 0.25 + p.o) % 1); p.l.position.set(p.x + Math.sin(t * 2 + p.o) * 0.4, 4 - k * 4, p.z); p.l.rotation.set(t * 2 + p.o, t + p.o, 0); });
}
function room(scene) {
  sky(scene, 'night');
  scene.background = new THREE.Color(0x141024);
  ground(scene, 'planks', 12);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshLambertMaterial({ map: T.planks([12, 6]), color: 0x8a8aa8 }));
  wall.position.set(0, 3, -2.5); scene.add(wall);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.5), new THREE.MeshBasicMaterial({ map: nightView() }));
  view.position.set(-0.2, 2.4, -2.45); scene.add(view);
  scene.add(box(2.1, 0.12, 0.12, 0x4a2c16, -0.2, 3.18, -2.4), box(2.1, 0.12, 0.12, 0x4a2c16, -0.2, 1.62, -2.4));
  scene.add(box(0.12, 1.7, 0.12, 0x4a2c16, -1.2, 2.4, -2.4), box(0.12, 1.7, 0.12, 0x4a2c16, 0.8, 2.4, -2.4), box(0.08, 1.6, 0.08, 0x4a2c16, -0.2, 2.4, -2.4));
  const moon = new THREE.DirectionalLight(0x8fa8ff, 1.2); moon.position.set(1, 3, -6); scene.add(moon);
  // cama
  scene.add(box(1.4, 0.5, 2.4, 0x4a2c16, -1.2, 0.25, -1.0));
  scene.add(box(1.36, 0.12, 2.3, 0x6a4a9a, -1.2, 0.56, -1.0));
  scene.add(box(1.1, 0.2, 0.5, 0xf0e8f8, -1.2, 0.72, -1.95));
  // póster y vela
  const poster = textPlane('✝', 0.7, 0.9, '#1a1420', '#bcbcc8', 'bold 200px DejaVu Sans'); poster.position.set(-2.6, 2.4, -2.44); scene.add(poster);
  scene.add(box(0.5, 0.5, 0.5, 0x3a2418, 0.4, 0.25, -1.9));
  const candle = box(0.08, 0.2, 0.08, 0xf4f0e0, 0.4, 0.6, -1.9); scene.add(candle);
  const fl = box(0.05, 0.08, 0.05, 0xffc040, 0.4, 0.75, -1.9); fl.material.emissive = new THREE.Color(0xffa020); scene.add(fl);
  const p = new THREE.PointLight(0xffa850, 5, 5); p.position.set(0.4, 0.9, -1.6); scene.add(p);
  return { p, fl };
}
function nightView() {
  return pixTex(64, 48, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 48); gr.addColorStop(0, '#0b1030'); gr.addColorStop(1, '#22305a'); g.fillStyle = gr; g.fillRect(0, 0, 64, 48);
    g.fillStyle = '#f4f0d0'; g.fillRect(46, 6, 6, 6); g.fillStyle = '#0b1030'; g.fillRect(48, 6, 4, 4);
    g.fillStyle = '#f4f0d0'; g.fillRect(46, 6, 2, 6); g.fillRect(46, 10, 6, 2);
    g.fillStyle = '#08140c';
    for (let x = 0; x < 64; x += 7) { const h = 14 + (x * 13 % 9); g.fillRect(x + 2, 48 - h, 3, h); g.fillRect(x, 48 - h - 4, 7, 8); g.fillRect(x + 1, 48 - h - 8, 5, 5); }
    g.fillStyle = '#ffffff'; for (const [x, y] of [[8, 4], [20, 9], [33, 3], [58, 16], [14, 15]]) g.fillRect(x, y, 1, 1);
  });
}
// dibujo con crayones: Melisa de la mano de un fantasmita
function drawingTex() {
  const c = document.createElement('canvas'); c.width = 360; c.height = 300; const g = c.getContext('2d');
  g.fillStyle = '#fbf6e4'; g.fillRect(0, 0, 360, 300);
  const crayon = (col, w, pts) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => { const jx = x + Math.sin(i * 7.3) * 2, jy = y + Math.cos(i * 5.1) * 2; i ? g.lineTo(jx, jy) : g.moveTo(jx, jy); }); g.stroke(); };
  // pasto y árboles
  crayon('#3fa34a', 6, [[0, 270], [60, 266], [120, 272], [200, 265], [280, 271], [360, 267]]);
  for (const x of [30, 320]) { crayon('#6b4426', 10, [[x, 268], [x, 200]]); g.fillStyle = '#2f8f3f'; g.beginPath(); g.arc(x, 180, 34, 0, 7); g.fill(); }
  // sol
  g.fillStyle = '#ffcf3a'; g.beginPath(); g.arc(310, 45, 24, 0, 7); g.fill();
  // niña de negro con pelo largo
  g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(130, 120, 26, 0, 7); g.fill(); g.fillRect(104, 120, 52, 60);
  g.fillStyle = '#f6e2e2'; g.beginPath(); g.arc(130, 125, 18, 0, 7); g.fill();
  g.fillStyle = '#222'; g.fillRect(122, 122, 4, 4); g.fillRect(134, 122, 4, 4);
  g.fillStyle = '#1a1a1a'; g.beginPath(); g.moveTo(110, 150); g.lineTo(150, 150); g.lineTo(162, 215); g.lineTo(98, 215); g.fill();
  crayon('#bbbbbb', 4, [[130, 160], [130, 185]]); crayon('#bbbbbb', 4, [[121, 170], [139, 170]]);
  crayon('#1a1a1a', 6, [[118, 215], [116, 262]]); crayon('#1a1a1a', 6, [[142, 215], [144, 262]]);
  crayon('#1a1a1a', 6, [[106, 160], [88, 195]]);
  // fantasmita
  g.fillStyle = '#ffffff'; g.strokeStyle = '#555'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(205, 250); g.lineTo(205, 170); g.arc(232, 170, 27, Math.PI, 0); g.lineTo(259, 250); g.lineTo(246, 238); g.lineTo(232, 250); g.lineTo(218, 238); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#111'; g.fillRect(220, 168, 7, 9); g.fillRect(238, 168, 7, 9);
  crayon('#ff6f91', 4, [[224, 196], [232, 202], [240, 196]]);
  // de la mano
  crayon('#1a1a1a', 6, [[154, 165], [184, 190]]); crayon('#999', 6, [[184, 190], [207, 198]]);
  // corazón y "MELISA"
  g.fillStyle = '#e8384f'; g.beginPath(); g.moveTo(190, 120); g.bezierCurveTo(170, 95, 150, 120, 190, 145); g.bezierCurveTo(230, 120, 210, 95, 190, 120); g.fill();
  g.fillStyle = '#7a3ab0'; g.font = 'bold 34px DejaVu Sans'; g.fillText('MELISA', 40, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function nameTag(c, text) {
  const tag = textPlane(text, 0.42, 0.26, '#ffffff', '#c01828', 'bold 70px DejaVu Sans');
  tag.position.set(1.2 * S, 1.6 * S, 3.15 * S); c.body.add(tag); return tag;
}

// =====================================================================
// 0:00 GANCHO — un vecino voltea al oír su nombre y el bosque se lo lleva
shot(0, 3.4, (s) => {
  sky(s, 'dusk'); const life = nightForest(s, { n: 30, seed: 4 });
  const v = put(s, char('gris', { mirror: true }), 0, 1.2, 0);
  const g = makeGhost(0.7); g.root.position.set(2.6, 0, -4.2); s.add(g.root);
  const sign = textPlane('¡NO VOLTEES!', 1.5, 0.5, '#f4e3b5', '#8a1a1a', 'bold 90px DejaVu Sans');
  sign.position.set(-1.25, 2.3, -1.4); sign.rotation.y = 0.25; s.add(sign);
  s.add(box(0.12, 2.1, 0.12, 0x5a3a1a, -1.25, 1.05, -1.45));
  const pf = burst(s, 0, 0.8, 1.2);
  const mr = mirrorProp(s, 0.2, 1.6); mr.visible = false;
  return { v, g, life, pf, mr };
}, (o, lt) => {
  o.life(lt); o.g.float(lt);
  o.g.root.visible = lt < 1.3; o.g.root.position.x = 2.6 - ease(seg(lt, 0.8, 1.3)) * 0.8;
  const turn = ease(seg(lt, 1.5, 2.0));
  o.v.pose({ look: turn * 1.2, shake: lt > 1.0 && lt < 1.6 ? lt : 0, walk: lt < 1.0 ? lt * 7 : 0 });
  o.v.root.rotation.y = turn * 2.2;
  const gone = ease(seg(lt, 2.1, 2.45));
  o.v.root.scale.setScalar(Math.max(0.001, 1 - gone)); o.v.root.rotation.y += gone * 8; o.v.root.position.z = 1.2 - gone * 3;
  o.pf(lt - 2.1);
  o.mr.visible = lt > 2.3;
  camLerp(o.camera, [0, 2.2, 7.5], [0, 1.9, 4.6], [0, 1.6, 0], [0, 1.5, 0], seg(lt, 0, 3.4));
}, (ctx, lt) => {
  fx.vignette(ctx, 0.55, '20,0,40');
  fx.ghostText(ctx, 'Raúl…', lt, 0.2, W * 0.72, H * 0.33, { until: 2.1 });
  fx.ghostText(ctx, 'Raaúl…', lt, 0.8, W * 0.3, H * 0.24, { until: 2.1, size: 48 });
  fx.flash(ctx, lt, 2.1, 0.4);
  fx.stamp(ctx, '¡NO\nVOLTEES!', lt, 2.6, { size: 120, y: H * 0.3 });
}, (lt) => ({ shake: shakeAt(lt, 2.1, 22, 0.7), zoom: punch(lt, 2.6, 0.14) }));

// 0:03 Todos llevan espejos en la cabeza (la rana salta feliz)
shot(3.4, 5.6, (s) => {
  sky(s, 'day'); const life = village(s);
  const r = put(s, RANA(true), 0, -3, 0);
  const g = put(s, GATA(true), -2.2, -5, 0.3), a = put(s, AZUL(true), 2.3, -6, -0.3);
  return { life, r, g, a };
}, (o, lt) => {
  o.life(lt + 3.4);
  const hop = Math.abs(Math.sin(lt * 6)); o.r.root.position.set(0, hop * 0.45, -3 + lt * 1.5);
  o.r.pose({ armsUp: 0.6 + hop * 0.4, walk: lt * 12, walkAmt: 0.4 });
  if (o.r.ears) o.r.ears.forEach((e, i) => { e.rotation.z = Math.sin(lt * 12 + i) * 0.2; });
  o.g.pose({ walk: lt * 8 }); o.g.root.position.z = -5 + lt * 0.8; o.a.pose({ walk: lt * 8 + 1 }); o.a.root.position.z = -6 + lt * 0.7;
  camLerp(o.camera, [0.5, 1.2, 4.4], [0.3, 1.3, 3.6], [0, 1.4, -1.5], [0, 1.3, -0.2], seg(lt, 0, 2.2));
}, (ctx, lt) => { fx.emoji(ctx, '🪞', lt, 0.4, W * 0.8, H * 0.2, 120); fx.emoji(ctx, '🐸', lt, 0.9, W * 0.2, H * 0.25, 100); });

// 0:05 Al diablito le pusieron de nombre "Nadie"
shot(5.6, 7.6, (s) => {
  sky(s, 'day'); const life = village(s, { walkers: [['rubio', { mirror: true }, -6, 6, -7, 1]] });
  const d = put(s, DIAB(), 0, 0, 0.15); nameTag(d, 'ME LLAMO:\nNADIE');
  return { life, d };
}, (o, lt) => {
  o.life(lt + 5.6);
  const rub = Math.sin(lt * 14) * 0.15;
  o.d.pose({ hug: 0.75 + rub, tiltHead: Math.sin(lt * 3) * 0.18, lean: Math.sin(lt * 2) * 0.05 });
  o.d.root.position.y = Math.abs(Math.sin(lt * 5)) * 0.05;
  if (o.d.tail) o.d.tail.rotation.y = Math.sin(lt * 8) * 0.7;
  camLerp(o.camera, [0.4, 1.6, 4.6], [0.1, 1.6, 3.6], [0, 1.35, 0], [0, 1.4, 0], seg(lt, 0, 2));
}, (ctx, lt) => { fx.emoji(ctx, '😈', lt, 1.35, W * 0.78, H * 0.22, 130); fx.stamp(ctx, 'NADIE', lt, 1.4, { size: 90, color: '#ff4d4d', y: H * 0.14 }); },
(lt) => ({ zoom: punch(lt, 1.4, 0.15) }));

// 0:07 El de la tele camina de espaldas… y choca
shot(7.6, 10, (s) => {
  sky(s, 'day'); const life = village(s, { walkers: [['nube', { mirror: true }, -6, 6, -8, 0.8]] });
  lampPost(s, -1.72, -0.45);
  const t = put(s, TELE(), 3, 0, Math.PI / 2);
  return { life, t };
}, (o, lt) => {
  o.life(lt + 7.6);
  const x = Math.max(-1.25, 3 - lt * 2.4); o.t.root.position.x = x;
  const bonk = lt > 1.78;
  o.t.pose(bonk ? { lean: Math.sin((lt - 1.78) * 12) * 0.25 * Math.max(0, 1 - (lt - 1.78)), shake: lt < 2.2 ? lt : 0 } : { walk: -lt * 9 });
  if (o.t.screen) o.t.screen.material.opacity = bonk ? (Math.sin(lt * 40) > 0 ? 0.8 : 0.1) : (Math.sin(lt * 23) > 0.7 ? 0.3 : 0);
  camLerp(o.camera, [1.4, 1.8, 6.6], [0.2, 1.7, 5.6], [1, 1.2, 0], [-0.8, 1.3, 0], seg(lt, 0, 2.2));
}, (ctx, lt) => { fx.emoji(ctx, '💫', lt, 1.8, W * 0.38, H * 0.3, 110); fx.emoji(ctx, '⭐', lt, 1.9, W * 0.6, H * 0.26, 80); fx.stamp(ctx, '¡BONK!', lt, 1.8, { size: 80, color: '#ffe11a', y: H * 0.16, rot: 0.1 }); },
(lt) => ({ shake: shakeAt(lt, 1.8, 14, 0.4) }));

// 0:10 Y hasta el perro del alcalde usa collarín
shot(10, 12, (s) => {
  sky(s, 'day'); const life = village(s, { walkers: false });
  const a = put(s, ALC(), 2.5, 0, -Math.PI / 2);
  const dog = makeDog(true); dog.root.position.set(1, 0, 0.2); dog.root.rotation.y = -Math.PI / 2; s.add(dog.root);
  const leash = box(1, 0.03, 0.03, 0xc0392b); s.add(leash);
  return { life, a, dog, leash };
}, (o, lt) => {
  o.life(lt + 10);
  const x = 2.5 - lt * 0.9; o.a.root.position.x = x; o.a.pose({ walk: lt * 7, nod: -0.2, point: 0.35 });
  o.dog.root.position.x = x - 1.5; o.dog.legs.forEach((l, i) => { l.rotation.x = Math.sin(lt * 14 + i * 1.6) * 0.5; });
  o.dog.head.rotation.y = Math.sin(lt * 3) * 0.6; o.dog.tail.rotation.y = Math.sin(lt * 16) * 0.5;
  o.leash.position.set(x - 0.95, 0.92, 0.2); o.leash.scale.x = 1.3; o.leash.rotation.z = 0.27;
  camLerp(o.camera, [1.0, 1.5, 6.4], [0.6, 1.4, 5.8], [1.0, 1.0, 0], [0.5, 1.0, 0], seg(lt, 0, 2));
}, (ctx, lt) => { fx.emoji(ctx, '🐶', lt, 0.9, W * 0.25, H * 0.3, 110); fx.emoji(ctx, '🙄', lt, 1.2, W * 0.75, H * 0.22, 100); });

// 0:12 Dicen que la voz del bosque imita a alguien que quieres…
shot(12, 16, (s) => {
  sky(s, 'night'); const life = nightForest(s, { n: 36, seed: 7 });
  const g = makeGhost(0.75); g.root.position.set(-2.2, 0, -7); s.add(g.root);
  return { life, g };
}, (o, lt) => {
  o.life(lt); o.g.float(lt); o.g.root.visible = lt > 1.6 && lt < 2.6; o.g.root.position.x = -2.2 - ease(seg(lt, 2.1, 2.6)) * 1.2;
  camLerp(o.camera, [0, 1.6, 6], [0, 1.6, 1.5], [0, 1.4, -5], [0, 1.4, -8], seg(lt, 0, 4));
}, (ctx, lt) => {
  fx.tint(ctx, 'rgba(20,10,60,0.25)'); fx.vignette(ctx, 0.8, '5,0,20');
  fx.ghostText(ctx, '¿hija?…', lt, 0.4, W * 0.3, H * 0.36, { until: 2.6 });
  fx.ghostText(ctx, 'ven…', lt, 1.4, W * 0.7, H * 0.28, { until: 3.6 });
  fx.letterbox(ctx, 1);
});

// 0:15 …y el que voltea, no regresa (solo queda su espejo)
shot(16, 18, (s) => {
  sky(s, 'night'); const life = nightForest(s, { n: 26, seed: 11 });
  mirrorProp(s, 0, 0); const leaves = fallingLeaves(s, 16, 4);
  for (let i = 0; i < 20; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshLambertMaterial({ map: T.dryLeaf() })); l.rotation.x = -Math.PI / 2; l.position.set((Math.random() - 0.5) * 3, 0.02, (Math.random() - 0.5) * 3); s.add(l); }
  const lt2 = new THREE.PointLight(0x9fb8ff, 4, 6); lt2.position.set(0, 2, 1); s.add(lt2);
  return { life, leaves };
}, (o, lt) => {
  o.life(lt); o.leaves(lt);
  camLerp(o.camera, [0.4, 3.2, 3.2], [0.1, 1.4, 1.4], [0, 0, 0], [0, 0, 0], seg(lt, 0, 2));
}, (ctx, lt) => {
  fx.vignette(ctx, 0.85, '0,0,10'); fx.letterbox(ctx, 1);
  fx.stamp(ctx, 'NO REGRESA', lt, 1.2, { size: 80, color: '#e8e8f0', y: H * 0.2, rot: 0 });
  fx.flash(ctx, lt, 1.2, 0.3, '120,0,0');
}, (lt) => ({ zoom: punch(lt, 1.2, 0.1) }));

// 0:18 Me mudé con mi primo un miércoles… (llega el camión al pueblo)
shot(18, 21.5, (s) => {
  sky(s, 'day'); const life = village(s, { walkers: [['rubio', { mirror: true }, -8, -3, -7, 0.8], ['nube', { mirror: true }, 3, 8, -9, 0.7]] });
  const tr = makeTruck(); tr.root.position.set(0, 0, -22); s.add(tr.root);
  const dustG = new THREE.Group(); s.add(dustG); const dust = puffs(dustG, 12, 0, 0.3, 0, 0xcbb38a, 0.35);
  const g = put(s, GATA(true), -1.7, 2.6, 0.6); const r = put(s, RANA(true), 2.3, 2.4, -0.6);
  return { life, tr, dust, dustG, g, r };
}, (o, lt) => {
  o.life(lt + 18);
  const k = ease(seg(lt, 0, 2.8)); const z = lerp(-24, -1.5, k); o.tr.root.position.z = z; o.tr.drive(z, 1 - seg(lt, 2.6, 3));
  o.dustG.position.z = z - 1.8; o.dustG.visible = lt < 3; o.dust(lt, 0.9, 0.8, 1.2);
  o.g.pose({ tiltHead: Math.sin(lt * 4) * 0.25, look: 0.5 }); o.r.root.position.y = Math.abs(Math.sin(lt * 5)) * 0.3; o.r.pose({ armsUp: 0.8, look: -0.5 });
  camLerp(o.camera, [0.7, 2.6, 9.5], [0.5, 2.0, 7.6], [0, 1.5, z + 1], [0, 1.4, z + 1], seg(lt, 0, 3.5));
}, (ctx, lt) => { fx.stamp(ctx, 'MIÉRCOLES', lt, 0.5, { size: 72, color: '#ffffff', stroke: '#2458a8', y: H * 0.13, rot: -0.04 }); fx.emoji(ctx, '🚚', lt, 0.2, W * 0.85, H * 0.3, 90); });

// 0:21 Mi primo bajó del camión y gritó: ¡MELISA, LAS CAJAS!
shot(21.5, 25, (s) => {
  sky(s, 'day'); const life = village(s, { walkers: false });
  const tr = makeTruck(); tr.root.position.set(0, 0, -1.5); tr.root.rotation.y = 0; s.add(tr.root);
  const p = put(s, PRIMO(), -0.9, 2.6, 0.15); const m = put(s, MEL(), 1.5, 2.1, -0.4);
  const boxes = new THREE.Group(); for (let i = 0; i < 3; i++) boxes.add(box(0.6, 0.38, 0.5, [0xc89a5c, 0xb8864a, 0xd4a86a][i], (i % 2) * 0.06, i * 0.4, 0)); p.tilt.add(boxes); boxes.position.set(0, 2.35, 0);
  const t2 = put(s, TELE(), -4, -2, 0.5), g2 = put(s, BRUJA(), 4.2, -2.5, -0.5);
  return { life, p, m, t2, g2 };
}, (o, lt) => {
  o.life(lt + 21.5);
  const walk = lt < 1.8; o.p.root.position.z = 2.6 + Math.min(lt, 1.8) * 0.4;
  o.p.pose({ walk: walk ? lt * 9 : 0, armsUp: 0.95 });
  const shout = lt > 2.25;
  if (shout) { o.p.pose({ armsUp: 0.95, nod: -0.3, shake: lt }); }
  o.m.pose({ tiltHead: shout ? 0.25 : Math.sin(lt * 1.5) * 0.06, look: shout ? 0.6 : 0, nod: shout ? 0.1 : 0 });
  o.m.root.position.y = shout && lt < 2.5 ? Math.sin((lt - 2.25) * 12) * 0.15 : 0;
  o.t2.root.position.x = -4 - lt * 0.4; o.t2.pose({ walk: -lt * 6 }); o.g2.root.position.y = 0.1 + Math.sin(lt * 2) * 0.08;
  if (lt < 2.25) camLerp(o.camera, [0.2, 2.0, 9.5], [0, 1.8, 8], [0, 1.4, 1.5], [0, 1.4, 2], seg(lt, 0, 2.2));
  else camLerp(o.camera, [-0.6, 1.9, 7.6], [-0.7, 1.9, 7.0], [-0.9, 1.9, 3], [-0.9, 1.95, 3], seg(lt, 2.25, 3.5));
}, (ctx, lt) => {
  if (lt > 2.25) { fx.speedLines(ctx, lt, 0.75, '255,240,120'); fx.stamp(ctx, '¡MELISA!', lt, 2.3, { size: 104, color: '#d9a8ff', y: H * 0.2 }); fx.emoji(ctx, '📦', lt, 2.4, W * 0.82, H * 0.38, 90); }
  else fx.emoji(ctx, '🏠', lt, 0.6, W * 0.82, H * 0.2, 90);
}, (lt) => ({ shake: lt > 2.25 && lt < 3.3 ? 12 : 0, zoom: punch(lt, 2.25, 0.1, 0.5) }));

// 0:25 Al de la tele se le cayó el café
shot(25, 26.6, (s) => {
  sky(s, 'day'); const life = village(s, { walkers: false });
  const t = put(s, TELE(), 0, 0, 0.25);
  const cup = box(0.16, 0.2, 0.16, 0xffffff); s.add(cup); const cof = box(0.13, 0.02, 0.13, 0x4a2a10); cup.add(cof); cof.position.y = 0.1;
  const puddle = box(0.8, 0.02, 0.6, 0x5a3416, 0.4, 0.01, 0.6); puddle.scale.set(0.01, 1, 0.01); s.add(puddle);
  return { life, t, cup, puddle };
}, (o, lt) => {
  o.life(lt + 25);
  const drop = seg(lt, 0.35, 0.75);
  o.t.pose({ hold: drop ? 0.9 * (1 - drop) : 0.9, armsUp: drop > 0 ? 0.6 * drop : 0, shake: lt > 0.35 ? lt : 0 });
  if (o.t.screen) o.t.screen.material.opacity = Math.sin(lt * 30) > 0 && lt > 0.35 ? 0.85 : 0.05;
  o.cup.position.set(0.45, lerp(1.15, 0.1, drop * drop), lerp(0.55, 0.7, drop)); o.cup.rotation.z = drop * 2.2;
  const pk = ease(seg(lt, 0.7, 1.0)); o.puddle.scale.set(Math.max(0.01, pk), 1, Math.max(0.01, pk));
  camLerp(o.camera, [0.4, 1.6, 3.6], [0.4, 1.4, 3.2], [0.1, 1.2, 0], [0.2, 1.0, 0], seg(lt, 0, 1.6));
}, (ctx, lt) => { fx.emoji(ctx, '☕', lt, 0.4, W * 0.75, H * 0.45, 100); fx.emoji(ctx, '😱', lt, 0.5, W * 0.3, H * 0.2, 120); },
(lt) => ({ shake: shakeAt(lt, 0.72, 10, 0.3) }));

// 0:26 la rana se desmayó
shot(26.6, 27.8, (s) => {
  sky(s, 'day'); const life = village(s, { walkers: false });
  const r = put(s, RANA(), 0, 0, 0.2); return { life, r };
}, (o, lt) => {
  o.life(lt + 26.6);
  const f = ease(seg(lt, 0.25, 0.6));
  o.r.root.position.y = lt < 0.25 ? Math.abs(Math.sin(lt * 10)) * 0.3 : 0;
  o.r.pose({ faint: f, armsUp: 0.9 * (1 - f) + 0.5 * f });
  o.r.tilt.position.y = f * 0.1;
  camLerp(o.camera, [0.3, 1.6, 3.6], [0.3, 1.1, 3.0], [0, 1.2, 0], [0, 0.4, -0.5], seg(lt, 0, 1.2));
}, (ctx, lt) => { fx.emoji(ctx, '💫', lt, 0.55, W * 0.5, H * 0.35, 120); fx.stamp(ctx, 'PLOF', lt, 0.6, { size: 80, color: '#7bd84a', y: H * 0.18 }); },
(lt) => ({ shake: shakeAt(lt, 0.6, 12, 0.3) }));

// 0:27 y el diablito se escondió en un arbusto
shot(27.8, 29.6, (s) => {
  sky(s, 'day'); const life = village(s, { walkers: false });
  const b = bush(s, 0.6, 0, 1.15);
  const d = put(s, DIAB(), -1.6, 0.6, Math.PI / 2);
  return { life, b, d };
}, (o, lt) => {
  o.life(lt + 27.8);
  const j = seg(lt, 0.2, 0.75);
  o.d.root.position.set(lerp(-1.6, 0.6, j), Math.sin(j * Math.PI) * 1.2 - (j >= 1 ? 0.6 : 0), lerp(0.6, 0, j));
  o.d.root.rotation.y = j >= 1 ? Math.PI : Math.PI / 2; o.d.pose({ armsUp: j > 0 && j < 1 ? 1 : 0 });
  if (o.d.tail) o.d.tail.rotation.y = Math.sin(lt * 14) * 0.8;
  o.b.rotation.z = lt > 0.75 ? Math.sin(lt * 30) * 0.06 * Math.max(0, 1.6 - lt) : 0;
  camLerp(o.camera, [0, 1.6, 6.2], [0.3, 1.4, 5.2], [-0.3, 1.0, 0], [0.4, 0.9, 0], seg(lt, 0, 1.8));
}, (ctx, lt) => { fx.emoji(ctx, '🙈', lt, 0.85, W * 0.72, H * 0.25, 110); });

// 0:29 Esa noche, desde el bosque, alguien repetía mi nombre
shot(29.6, 32.6, (s) => {
  const r = room(s);
  const m = put(s, MEL(), -1.2, -1.3, 0.2); m.root.position.y = 0.0;
  return { r, m };
}, (o, lt) => {
  o.r.p.intensity = 4.5 + Math.sin(lt * 17) * 0.6;
  o.m.pose({ look: Math.sin(lt * 1.2) * 0.5 + 0.3, nod: -0.05 });
  o.m.legL.rotation.x = o.m.legR.rotation.x = -Math.PI / 2;
  o.m.armL.rotation.x = o.m.armR.rotation.x = -0.9;
  camLerp(o.camera, [0.4, 1.8, 3.8], [0.1, 1.7, 3.0], [-0.6, 1.6, -1.6], [-0.7, 1.6, -1.8], seg(lt, 0, 3));
}, (ctx, lt) => {
  fx.vignette(ctx, 0.7, '10,0,30');
  fx.ghostText(ctx, 'Melisa…', lt, 0.3, W * 0.7, H * 0.25, { until: 2.4 });
  fx.ghostText(ctx, 'Meliiisa…', lt, 1.2, W * 0.35, H * 0.18, { until: 3, size: 50 });
  fx.emoji(ctx, '😰', lt, 2.1, W * 0.2, H * 0.4, 90);
});

// 0:32 Y en mi ventana apareció un dibujo: yo… de la mano de un fantasmita
shot(32.6, 36.6, (s) => {
  sky(s, 'night'); s.background = new THREE.Color(0x0b1030);
  const frame = new THREE.Group(); s.add(frame);
  frame.add(new THREE.Mesh(new THREE.PlaneGeometry(4, 3.2), new THREE.MeshBasicMaterial({ map: nightView() })));
  for (const [w, h, x, y] of [[4.4, 0.25, 0, 1.7], [4.4, 0.25, 0, -1.7], [0.25, 3.6, -2.1, 0], [0.25, 3.6, 2.1, 0], [0.12, 3.4, 0, 0]]) frame.add(box(w, h, 0.2, 0x4a2c16, x, y, 0.1));
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.42), new THREE.MeshLambertMaterial({ map: drawingTex(), side: THREE.DoubleSide }));
  paper.position.set(0.95, -0.1, 0.15); paper.rotation.z = -0.05; frame.add(paper);
  for (const [x, y] of [[0.2, 0.6], [1.7, 0.55]]) frame.add(box(0.3, 0.08, 0.02, 0xe8e0a0, x, y, 0.17));
  const l = new THREE.PointLight(0xffc890, 8, 6); l.position.set(0.5, 0, 2); s.add(l);
  return { paper };
}, (o, lt) => {
  o.paper.rotation.y = Math.sin(lt * 2) * 0.05;
  camLerp(o.camera, [0, 0, 6.5], [0.95, -0.1, 3.3], [0, 0, 0], [0.95, -0.1, 0], seg(lt, 0, 3.2));
}, (ctx, lt) => { fx.vignette(ctx, 0.6); fx.emoji(ctx, '❗', lt, 3.05, W * 0.82, H * 0.2, 120); },
(lt) => ({ zoom: punch(lt, 3.05, 0.14), shake: shakeAt(lt, 3.05, 8, 0.3) }));

// 0:36 Al otro día, el alcalde me señaló
function plaza(s) {
  sky(s, 'day'); const life = village(s, { walkers: false });
  const crowd = [[RANA(), -3, -1.5, 0.6], [GATA(), -2, -3, 0.4], [AZUL(), 2, -3, -0.4], [AMA(), 3.1, -1.6, -0.6], [TELE(), -3.6, 0.6, 0.9], [BRUJA(), 3.8, 0.4, -0.9]]
    .map(([c, x, z, r]) => put(s, c, x, z, r));
  return { life, crowd };
}
shot(36.6, 38.6, (s) => {
  const o = plaza(s);
  o.a = put(s, ALC(), 0, -1.2, 0); o.m = put(s, MEL(), 0.4, 2.6, Math.PI); o.p = put(s, PRIMO(), -0.9, 3.0, Math.PI);
  return o;
}, (o, lt) => {
  o.life(lt + 36.6);
  o.a.pose({ point: ease(seg(lt, 0.6, 1.0)), nod: -0.12 });
  o.crowd.forEach((c, i) => { c.pose({ look: Math.sin(lt * 2 + i) * 0.2 }); c.root.position.y = lt > 1.1 && lt < 1.4 ? 0.12 : 0; });
  camLerp(o.camera, [1.6, 2.2, 5.6], [1.2, 2.0, 4.8], [0, 1.4, -1], [0, 1.6, -1], seg(lt, 0, 2));
}, (ctx, lt) => { fx.stamp(ctx, '¡TÚ!', lt, 1.0, { size: 130, color: '#ff2a3a', y: H * 0.2 }); fx.emoji(ctx, '👉', lt, 1.0, W * 0.25, H * 0.32, 110); },
(lt) => ({ zoom: punch(lt, 1.0, 0.12) }));

// 0:38 —Desde que llegaste, la voz no se calla…
shot(38.6, 41.4, (s) => {
  const o = plaza(s); o.a = put(s, ALC(), 0, -1.2, 0); return o;
}, (o, lt) => {
  o.life(lt + 38.6);
  o.a.pose({ point: 1, lean: Math.sin(lt * 9) * 0.04, nod: -0.1 + Math.sin(lt * 7) * 0.05, shake: lt });
  camLerp(o.camera, [0.2, 1.75, 1.4], [0.05, 1.8, 0.85], [0, 1.72, -1.2], [0, 1.78, -1.2], seg(lt, 0, 2.8));
}, (ctx, lt) => { fx.tint(ctx, 'rgba(160,0,0,0.18)'); fx.vignette(ctx, 0.7, '80,0,0'); fx.emoji(ctx, '💢', lt, 0.3, W * 0.78, H * 0.22, 110); },
(lt) => ({ shake: 4 + Math.sin(lt * 3) * 2 }));
// …Esta noche vas tú sola al bosque.
shot(41.4, 43.6, (s) => {
  const o = plaza(s); o.m = put(s, MEL(), 0, 0, 0); o.p = put(s, PRIMO(), -1.0, -0.6, 0.3);
  const taco = box(0.22, 0.12, 0.12, 0xe8c070); o.p.armR.add(taco); taco.position.set(0, -0.78, 0.12);
  return o;
}, (o, lt) => {
  o.life(lt + 41.4);
  o.m.pose({ tiltHead: 0.12, nod: 0.08, shake: lt > 1.2 && lt < 1.6 ? lt : 0 });
  o.p.pose({ hold: 0.8 + Math.sin(lt * 8) * 0.25, look: 0.3 });
  o.crowd.forEach((c, i) => c.pose({ armsUp: lt > 1.3 ? 0.7 : 0, look: 0.2 * Math.sin(i) }));
  camLerp(o.camera, [0.4, 1.7, 3.9], [0.2, 1.7, 3.1], [-0.35, 1.5, 0], [-0.25, 1.55, 0], seg(lt, 0, 2.2));
}, (ctx, lt) => { fx.emoji(ctx, '💧', lt, 0.5, W * 0.62, H * 0.27, 80); fx.emoji(ctx, '🌮', lt, 0.9, W * 0.2, H * 0.4, 80); fx.stamp(ctx, 'SOLA', lt, 1.3, { size: 100, color: '#ffffff', stroke: '#5a0a0a', y: H * 0.18 }); },
(lt) => ({ zoom: punch(lt, 1.3, 0.12) }));

// 0:43 Entré. Silencio…
shot(43.6, 47.4, (s) => {
  sky(s, 'night'); const life = nightForest(s, { n: 40, seed: 21 });
  const m = put(s, MEL(), 0, 2, Math.PI);
  const la = lantern(s, 0xffc870, 9); m.armR.add(la); la.position.set(0, -0.8, 0.15);
  return { life, m };
}, (o, lt) => {
  o.life(lt);
  const z = 2 - Math.min(lt, 2.6) * 0.9; o.m.root.position.z = z;
  o.m.pose({ walk: lt < 2.6 ? lt * 6 : 0, hold: 0.6 });
  camLerp(o.camera, [-2.4, 1.5, 5.0], [-1.8, 1.5, z + 2.6], [0, 1.15, 1.2], [0, 1.15, z - 0.6], seg(lt, 0, 3.8));
}, (ctx, lt) => { fx.vignette(ctx, 0.85, '0,0,15'); fx.letterbox(ctx, 1); if (lt > 2.2) fx.stamp(ctx, '…', lt, 2.3, { size: 120, color: '#ffffff', y: H * 0.25, rot: 0 }); });

// 0:47 «Meliiisa… ven conmigo al bosque.»
shot(47.4, 50.6, (s) => {
  sky(s, 'night'); const life = nightForest(s, { n: 30, seed: 22 });
  const m = put(s, MEL(), 0, 0, 0); const la = lantern(s, 0xffc870, 3); m.armR.add(la); la.position.set(0, -0.8, 0.15);
  const glow = new THREE.PointLight(0xd8c8ff, 0, 8); glow.position.set(0, 1.2, -2.5); s.add(glow);
  const orb = box(0.3, 0.3, 0.3, 0xffffff); orb.material.emissive = new THREE.Color(0xd8d0ff); orb.position.set(0.3, 1.4, -3); s.add(orb);
  return { life, m, glow, orb };
}, (o, lt) => {
  o.life(lt); o.m.pose({ hold: 0.5, shake: lt > 0.8 ? lt * 0.6 : 0, nod: 0.05 });
  o.glow.intensity = 3 + Math.sin(lt * 4) * 1.5; o.orb.position.z = -3 + lt * 0.5; o.orb.visible = Math.sin(lt * 9) > -0.5;
  camLerp(o.camera, [0, 1.7, 3.6], [0, 1.72, 2.75], [0, 1.55, 0], [0, 1.62, 0], seg(lt, 0, 3.2));
}, (ctx, lt) => {
  fx.tint(ctx, 'rgba(60,20,110,0.25)'); fx.vignette(ctx, 0.9, '15,0,35');
  fx.ghostText(ctx, 'Meliiisa…', lt, 0.1, W * 0.5, H * 0.18, { size: 70, rise: 8 });
  fx.ghostText(ctx, 'ven conmigo…', lt, 1.6, W * 0.62, H * 0.32, { size: 50, rise: 10 });
}, (lt) => ({ zoom: lt * 0.03, shake: lt > 0.8 ? 2 : 0 }));

// 0:50 Era MI voz.
shot(50.6, 52.2, (s) => {
  sky(s, 'night'); nightForest(s, { n: 20, seed: 23 });
  const m = put(s, MEL(), 0, 0, 0); const l = new THREE.PointLight(0xc8b0ff, 1.1, 4); l.position.set(1.1, 1.9, 1.4); s.add(l);
  return { m };
}, (o, lt) => {
  o.m.pose({ shake: lt * 0.8 });
  camLerp(o.camera, [0, 1.72, 3.0], [0, 1.72, 2.6], [0, 1.55, 0], [0, 1.58, 0], seg(lt, 0, 1.6));
}, (ctx, lt) => { fx.flash(ctx, lt, 0, 0.3, '200,160,255'); fx.vignette(ctx, 0.9, '20,0,40'); fx.stamp(ctx, 'MI VOZ', lt, 0.75, { size: 110, color: '#e3ccff', stroke: '#2a0a4a', y: H * 0.2, rot: 0 }); },
(lt) => ({ zoom: punch(lt, 0.75, 0.15), shake: 3 }));

// 0:52 Y volteé.
shot(52.2, 53.8, (s) => {
  sky(s, 'night'); const life = nightForest(s, { n: 30, seed: 24 });
  const m = put(s, MEL(), 0, 0, 0); const l = new THREE.PointLight(0xc8b0ff, 5, 5); l.position.set(0, 2.2, 1.5); s.add(l);
  return { life, m };
}, (o, lt) => {
  o.life(lt); const k = ease(seg(lt, 0.3, 1.2)); o.m.root.rotation.y = k * Math.PI; o.m.pose({ look: k < 0.5 ? k * 1.2 : 0 });
  if (o.m.hairBack) o.m.hairBack.rotation.y = Math.sin(k * Math.PI) * 0.3;
  camLerp(o.camera, [0.4, 1.7, 3.6], [0.2, 1.7, 3.0], [0, 1.5, 0], [0, 1.5, 0], seg(lt, 0, 1.6));
}, (ctx, lt) => { fx.vignette(ctx, 0.85, '10,0,25'); fx.letterbox(ctx, 1); fx.flash(ctx, lt, 1.25, 0.35); },
(lt) => ({ zoom: punch(lt, 1.2, 0.1) }));

// 0:53 Era un fantasmita. Llevaba cien años perdido…
shot(53.8, 58.4, (s) => {
  sky(s, 'night'); const life = nightForest(s, { n: 34, seed: 25 });
  const m = put(s, MEL(), -0.45, 1.1, Math.PI * 0.88);
  const g = makeGhost(0.75); g.root.position.set(0.5, 0, -0.4); s.add(g.root);
  return { life, m, g };
}, (o, lt) => {
  o.life(lt); o.g.float(lt, 0.06); o.g.face(lt > 2.2 ? 'sad' : 'normal');
  o.g.body.rotation.z = Math.sin(lt * 1.5) * 0.06; o.m.pose({ nod: 0.25 });
  camLerp(o.camera, [0.9, 1.6, 4.8], [0.5, 1.3, 3.9], [0.1, 1.0, 0.2], [0.15, 0.95, 0], seg(lt, 0, 4.6));
}, (ctx, lt) => { fx.vignette(ctx, 0.6, '10,10,40'); fx.emoji(ctx, '👻', lt, 0.4, W * 0.82, H * 0.18, 100, { until: 2.2 }); fx.stamp(ctx, '100 AÑOS', lt, 2.3, { size: 84, color: '#cfe0ff', stroke: '#101030', y: H * 0.16, rot: 0 }); });

// 0:58 y aprendió a imitar voces porque nadie le contestaba
shot(58.4, 61.8, (s) => {
  sky(s, 'night'); const life = nightForest(s, { n: 30, seed: 26 });
  const g = makeGhost(0.75); g.root.position.set(0, 0, 0); s.add(g.root); const leaves = fallingLeaves(s, 10, 4);
  return { life, g, leaves };
}, (o, lt) => {
  o.life(lt); o.leaves(lt); o.g.float(lt); o.g.face('sad'); o.g.body.rotation.y = Math.sin(lt * 0.9) * 0.6;
  camLerp(o.camera, [0, 2.6, 6.5], [0, 2.2, 5.0], [0, 0.8, 0], [0, 0.8, 0], seg(lt, 0, 3.4));
}, (ctx, lt) => {
  fx.tint(ctx, 'rgba(10,20,60,0.25)'); fx.vignette(ctx, 0.7);
  fx.bubble(ctx, '¿Mamá?', lt, 0.2, W * 0.3, H * 0.3, { until: 1.3 });
  fx.bubble(ctx, '¿Hola?', lt, 1.0, W * 0.7, H * 0.24, { until: 2.2 });
  fx.bubble(ctx, '¿Alguien?', lt, 1.9, W * 0.45, H * 0.17, { until: 3.4 });
  fx.emoji(ctx, '💔', lt, 2.7, W * 0.5, H * 0.4, 100);
});

// 1:01 Los que nunca regresaron estaban ahí, jugando con él
shot(61.8, 65, (s) => {
  sky(s, 'night'); const life = nightForest(s, { n: 30, seed: 27 });
  const g = makeGhost(0.75); s.add(g.root);
  const ring = [char('gris', { mirror: true }), char('rosa', { mirror: true }), char('rubio'), char('nube')];
  ring.forEach((c) => s.add(c.root));
  for (const [x, z] of [[-1.8, -1.5], [1.8, -1.6], [0, -2.6]]) { const l = lantern(s, 0xffb860, 4); l.position.set(x, 2.4, z); s.add(l); }
  return { life, g, ring };
}, (o, lt) => {
  o.life(lt); o.g.float(lt); o.g.face('happy'); o.g.root.position.set(0, 0.2, -0.8);
  o.ring.forEach((c, i) => {
    const a = lt * 1.1 + i * Math.PI / 2; c.root.position.set(Math.cos(a) * 1.5, Math.abs(Math.sin(lt * 6 + i)) * 0.2, -0.8 + Math.sin(a) * 1.5);
    c.root.rotation.y = -a; c.pose({ walk: lt * 8 + i, armsUp: 0.4 });
  });
  camLerp(o.camera, [0, 3.0, 7.0], [0.5, 2.6, 6.0], [0, 0.9, -0.8], [0, 0.9, -0.8], seg(lt, 0, 3.2));
}, (ctx, lt) => { fx.sparkles(ctx, lt, ['💛', '✨', '💜'], 12, 3); fx.vignette(ctx, 0.35); });

// 1:05 ¿Y la regla? La inventó el alcalde…
shot(65, 68.3, (s) => {
  const o = plaza(s); o.a = put(s, ALC(), 0, -1.2, 0); return o;
}, (o, lt) => {
  o.life(lt + 65);
  o.a.pose({ look: Math.sin(lt * 5) * 0.6, shake: lt > 1.1 ? lt : 0, hug: 0.4, nod: 0.1 });
  o.crowd.forEach((c) => { const dx = -c.root.position.x, dz = -1.2 - c.root.position.z; c.root.rotation.y = Math.atan2(dx, dz); c.pose({ hug: 0.6, nod: -0.1 }); });
  camLerp(o.camera, [1.2, 1.9, 2.6], [0.6, 1.85, 1.4], [0, 1.6, -1.2], [0, 1.7, -1.2], seg(lt, 0, 3.2));
}, (ctx, lt) => {
  fx.vignette(ctx, 0.7); fx.emoji(ctx, '💦', lt, 1.0, W * 0.72, H * 0.24, 90); fx.emoji(ctx, '❓', lt, 0.1, W * 0.25, H * 0.2, 100, { until: 1.1 });
  fx.stamp(ctx, '¡FUE ÉL!', lt, 1.15, { size: 96, color: '#ff2a3a', y: H * 0.15 });
}, (lt) => ({ zoom: punch(lt, 1.15, 0.12), shake: shakeAt(lt, 1.15, 10, 0.4) }));

// 1:08 …porque su abuelo lo dejó perdido (recuerdo en sepia, hace 100 años)
shot(68.3, 71.4, (s) => {
  sky(s, 'sepia'); ground(s, 'grass', 60);
  for (let i = 0; i < 14; i++) tree(s, -9 + (i % 7) * 3, -4 - Math.floor(i / 7) * 3, { seed: 80 + i });
  const ab = put(s, char('bisabuelo', { fedora: true }), 0.6, 0.5, Math.PI);
  const kid = put(s, char('nube', { scale: 0.62 }), -0.5, 2.2, Math.PI);
  return { ab, kid };
}, (o, lt) => {
  o.ab.root.position.z = 0.5 - lt * 1.3; o.ab.root.position.x = 0.6 + lt * 0.25; o.ab.pose({ walk: lt * 8 });
  o.kid.pose({ armsUp: 0.45 + Math.sin(lt * 4) * 0.2, look: Math.sin(lt * 2) * 0.3 }); o.kid.root.position.z = 2.2 - Math.min(lt, 1) * 0.3;
  camLerp(o.camera, [-0.3, 1.5, 5.6], [-0.5, 1.3, 4.8], [0, 0.9, -1], [0.1, 0.9, -2], seg(lt, 0, 3.2));
}, (ctx, lt) => {
  fx.tint(ctx, 'rgba(112,66,20,0.35)'); fx.vignette(ctx, 0.75, '40,20,0');
  for (let i = 0; i < 30; i++) { ctx.fillStyle = `rgba(255,240,220,${0.15 + (i % 3) * 0.05})`; ctx.fillRect((i * 97 + lt * 911) % W, (i * 53 + lt * 613) % H, 2, 2); }
  fx.stamp(ctx, 'HACE 100 AÑOS', lt, 0.1, { size: 64, color: '#f4e3c0', stroke: '#3a2410', y: H * 0.12, rot: 0 });
  fx.emoji(ctx, '😢', lt, 1.6, W * 0.3, H * 0.4, 80);
});

// 1:11 Lo tomé de la mano y regresamos todos.
shot(71.4, 74.1, (s) => {
  sky(s, 'dawn'); ground(s, 'grass', 70);
  for (let i = 0; i < 16; i++) tree(s, (i % 2 ? 1 : -1) * (2.5 + (i % 4)), 3 - Math.floor(i / 2) * 3, { seed: 90 + i });
  const m = put(s, MEL(), -0.35, 0, 0); const g = makeGhost(0.75); g.root.position.set(0.45, 0, 0); s.add(g.root);
  const fol = [char('gris', { mirror: true }), char('rosa', { mirror: true }), char('rubio'), char('nube')];
  fol.forEach((c, i) => put(s, c, (i % 2 ? 0.8 : -0.8), -2 - i * 1.1, 0));
  return { m, g, fol };
}, (o, lt) => {
  const z = lt * 0.9; o.m.root.position.z = z; o.g.root.position.z = z; o.m.pose({ walk: lt * 7, hug: 0.15 });
  o.g.float(lt, 0.04); o.m.armL.rotation.set(-0.2, 0, 0.5); o.g.face('happy'); o.g.aL.rotation.z = -0.9;
  o.fol.forEach((c, i) => { c.root.position.z = -2 - i * 1.1 + z; c.pose({ walk: lt * 7 + i }); });
  camLerp(o.camera, [0, 1.6, 4.5], [0, 1.5, 4.5 + 2.7], [0, 1.1, 0], [0, 1.1, 2.7], seg(lt, 0, 3));
}, (ctx, lt) => { fx.sparkles(ctx, lt, ['✨', '🤍'], 10, 5); fx.vignette(ctx, 0.3, '80,40,0'); });

// 1:14 Por primera vez en cien años… alguien le contestó.
shot(74.1, 77.6, (s) => {
  sky(s, 'dawn'); const life = village(s, { walkers: false });
  const m = put(s, MEL(), -0.5, 0.4, 0.3); const g = makeGhost(0.8); g.root.position.set(0.55, 0, 0.6); s.add(g.root);
  const p = put(s, PRIMO(), -1.6, -0.6, 0.4);
  const fans = [RANA(), GATA(), AZUL(), AMA(), TELE(), BRUJA()].map((c, i) => put(s, c, -3 + i * 1.2, -2.6, 0));
  return { life, m, g, p, fans };
}, (o, lt) => {
  o.life(lt + 74.1); o.g.float(lt, 0.05); o.g.face('happy'); o.g.root.rotation.y = -0.4;
  o.m.pose({ hug: ease(seg(lt, 1.6, 2.2)) * 0.8, nod: 0.1 }); o.m.root.rotation.y = 0.5;
  o.p.pose({ armsUp: 0.5 + Math.sin(lt * 10) * 0.3 });
  o.fans.forEach((c, i) => { c.root.position.y = Math.abs(Math.sin(lt * 5 + i)) * 0.25; c.pose({ armsUp: 0.9 }); });
  camLerp(o.camera, [0.6, 1.7, 5.6], [0.2, 1.5, 4.4], [0, 1.2, -0.4], [0, 1.1, 0], seg(lt, 0, 3.2));
}, (ctx, lt) => {
  fx.bubble(ctx, '¡Aquí estoy!', lt, 1.5, W * 0.38, H * 0.2, { size: 46, color: '#5a1a8a' });
  fx.sparkles(ctx, lt, ['💜', '✨', '🤍', '🥹'], 14, 7);
});

// 1:17 ¿Y el alcalde? Ahora él lleva el espejo en la cabeza.
shot(77.6, 80.8, (s) => {
  sky(s, 'day'); const life = village(s, { walkers: false });
  lampPost(s, -1.62, -0.45);
  const a = put(s, ALC(true), 2.4, 0, -Math.PI / 2);
  const dog = makeDog(true); dog.root.position.set(3.4, 0, 1.2); dog.root.rotation.y = -0.6; s.add(dog.root);
  const fans = [RANA(), DIAB(), TELE()].map((c, i) => put(s, c, -3 + i * 1.3, -2.5, 0.3));
  return { life, a, dog, fans };
}, (o, lt) => {
  o.life(lt + 77.6);
  const x = Math.max(-1.15, 2.4 - lt * 1.4); o.a.root.position.x = x;
  const bonk = lt > 2.55;
  o.a.pose(bonk ? { lean: 0.25 * Math.sin((lt - 2.55) * 14) * Math.max(0, 1 - (lt - 2.55)), shake: lt } : { walk: lt * 7, nod: -0.25 });
  o.fans.forEach((c, i) => { c.pose({ hug: 0.6, nod: Math.sin(lt * 12 + i) * 0.12 }); c.root.position.y = bonk ? Math.abs(Math.sin(lt * 9 + i)) * 0.15 : 0; });
  o.dog.tail.rotation.y = Math.sin(lt * 16) * 0.5;
  camLerp(o.camera, [1.2, 1.9, 6.4], [-0.4, 1.8, 5.4], [1.2, 1.3, 0], [-0.9, 1.4, 0], seg(lt, 0, 3));
}, (ctx, lt) => { fx.emoji(ctx, '🪞', lt, 0.5, W * 0.8, H * 0.18, 100); if (lt > 2.55) { fx.emoji(ctx, '😂', lt, 2.6, W * 0.2, H * 0.25, 110); fx.stamp(ctx, '¡BONK!', lt, 2.55, { size: 84, color: '#ffe11a', y: H * 0.14, rot: 0.08 }); } },
(lt) => ({ shake: shakeAt(lt, 2.55, 14, 0.4) }));

// 1:20 Suscríbete… o esta noche el bosque va a decir tu nombre.
shot(80.8, 85, (s) => {
  sky(s, 'dusk'); const life = nightForest(s, { n: 30, seed: 4 });
  const m = put(s, MEL(), 0, 1.2, 0);
  const g = makeGhost(0.55); g.root.position.set(0.55, 1.15, 0.9); s.add(g.root);
  return { life, m, g };
}, (o, lt) => {
  o.life(lt); o.g.float(lt, 0.03); o.g.face(lt > 2.2 ? 'happy' : 'normal');
  o.g.root.position.x = 0.55 + Math.max(0, Math.sin(lt * 1.6)) * 0.12; o.g.aR.rotation.z = -0.3 - Math.abs(Math.sin(lt * 8)) * 0.8;
  o.m.pose({ tiltHead: Math.sin(lt * 1.2) * 0.08, point: ease(seg(lt, 0.2, 0.6)) * 0.9 });
  camLerp(o.camera, [0, 1.75, 4.4], [0, 1.75, 3.5], [0, 1.6, 0], [0, 1.6, 0], seg(lt, 0, 4.2));
}, (ctx, lt) => { fx.vignette(ctx, 0.5, '20,0,40'); fx.subscribe(ctx, lt, 0.2, W / 2, H * 0.17); fx.emoji(ctx, '👀', lt, 2.6, W * 0.82, H * 0.32, 90); });

// 1:25 Porque en este pueblo, si escuchas tu nombre en el bosque… (vuelve al inicio)
shot(85, 89, (s) => {
  sky(s, 'dusk'); const life = nightForest(s, { n: 30, seed: 4 });
  const v = put(s, char('gris', { mirror: true }), 0, 1.2, 0);
  const sign = textPlane('¡NO VOLTEES!', 1.5, 0.5, '#f4e3b5', '#8a1a1a', 'bold 90px DejaVu Sans');
  sign.position.set(-1.25, 2.3, -1.4); sign.rotation.y = 0.25; s.add(sign); s.add(box(0.12, 2.1, 0.12, 0x5a3a1a, -1.25, 1.05, -1.45));
  return { life, v };
}, (o, lt, d) => {
  o.life(lt); o.v.pose({});
  camLerp(o.camera, [0, 3.2, 12], [0, 2.2, 7.5], [0, 1.4, -2], [0, 1.6, 0], seg(lt, 0, d));
}, (ctx, lt) => { fx.vignette(ctx, 0.55, '20,0,40'); fx.ghostText(ctx, 'tu nombre…', lt, 1.0, W * 0.5, H * 0.3, { size: 60 }); });
