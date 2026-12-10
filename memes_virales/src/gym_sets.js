// Escenarios del meme "Yo después de mi primer día en el gym" (Metamorphosis – INTERWORLD):
// gimnasio oscuro con neón rosa (estética phonk), espejo de verdad (Reflector) y la recámara del "día 2".
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { VoxelWorld } from './world.js';
import { pixTexture, stdMat, box, makeClock, makeLightShaft } from './xmas.js';
import { makeSign } from './xmas_sets.js';

const FONT = '"Liberation Sans", "DejaVu Sans", Arial, sans-serif';
// Medidas: 1 bloque = 16. Pared del fondo (espejo) en z = -48; pared del frente en z = 128.
export const GYM = { mirrorZ: -47.4, floor: 0, frontZ: 128 };

// ------------------------------------------------------------------ utilería
const M = {};
const mat = (k, o) => (M[k] ||= stdMat(o));
function cyl(r, h, m, seg = 20) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); c.castShadow = true; c.receiveShadow = true; return c; }

// Mancuerna a lo largo de X (el mango queda dentro del puño). kg: texto en los discos.
export function makeDumbbell({ size = 1, color = 0x1c1c22, kg = null, glow = 0 } = {}) {
  const g = new THREE.Group();
  const chrome = mat('chrome', { color: 0xd8dde6, metalness: 1, roughness: 0.28 });
  const plateM = kg ? stdMat({ color, roughness: 0.55, emissive: color, emissiveIntensity: glow }) : mat('plate' + color, { color, roughness: 0.6 });
  const h = cyl(0.55 * size, 7 * size, chrome, 12); h.rotation.z = Math.PI / 2; g.add(h);
  for (const s of [-1, 1]) {
    const p = cyl(2.3 * size, 1.8 * size, plateM, 6); p.rotation.z = Math.PI / 2; p.position.x = s * 4.2 * size; g.add(p);
    if (kg) {
      const lab = makeSign(3.4 * size, 1.5 * size, (ctx, w, h) => {
        ctx.fillStyle = '#fff'; ctx.font = `bold ${h * 0.8}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(kg, w / 2, h * 0.55);
      }, { px: 40, basic: true });
      lab.position.set(s * 5.15 * size, 0, 0); lab.rotation.y = s * Math.PI / 2; g.add(lab);
    }
  }
  return g;
}

// Barra olímpica a lo largo de X con discos de colores. plates: radios de afuera hacia adentro.
export function makeBarbell({ len = 64, plates = [9, 9, 8, 7], colors = [0xc0242c, 0x2450c0, 0xe0b020, 0x1c1c22] } = {}) {
  const g = new THREE.Group();
  const chrome = mat('chrome', { color: 0xd8dde6, metalness: 1, roughness: 0.28 });
  const bar = cyl(0.7, len, chrome, 14); bar.rotation.z = Math.PI / 2; g.add(bar);
  g.userData.plates = [];
  for (const s of [-1, 1]) {
    let x = len * 0.5 - 12;
    const col = cyl(1.4, 2, chrome, 14); col.rotation.z = Math.PI / 2; col.position.x = s * (x - 1.5); g.add(col);
    plates.forEach((r, i) => {
      const p = cyl(r, 2.4, mat('bump' + colors[i % colors.length], { color: colors[i % colors.length], roughness: 0.5 }), 28);
      p.rotation.z = Math.PI / 2; p.position.x = s * (x + 1.3 + i * 2.6); g.add(p); g.userData.plates.push(p);
    });
  }
  return g;
}

// Letrero de neón (texto que brilla con el bloom). color en 0..1; int > 1 para que florezca.
export function makeNeon(text, { w = 60, h = 14, color = [1, 0.25, 0.7], int = 3.2, font = 'bold italic', outline = true } = {}) {
  const tex = pixTexture(Math.round(w * 12), Math.round(h * 12), (ctx, W, H) => {
    ctx.font = `${font} ${H * 0.62}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = '#fff'; ctx.shadowBlur = H * 0.12;
    if (outline) { ctx.strokeStyle = '#fff'; ctx.lineWidth = H * 0.06; ctx.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H - H * 0.16); }
    ctx.fillStyle = '#fff'; ctx.fillText(text, W / 2, H * 0.54);
  });
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: new THREE.Color(color[0] * int, color[1] * int, color[2] * int) }));
  m.userData.base = [color[0] * int, color[1] * int, color[2] * int];
  m.userData.setOn = (k) => m.material.color.setRGB(m.userData.base[0] * k, m.userData.base[1] * k, m.userData.base[2] * k);
  return m;
}

// Espejo grande en la pared del fondo. Devuelve { group, glass(Reflector), panel(respaldo opaco) }
function makeMirror(A, { w = 120, h = 74, res = 1536 } = {}) {
  const g = new THREE.Group();
  const frame = mat('mframe', { color: 0x15161a, metalness: 0.7, roughness: 0.4 });
  box(w + 4, 2, 2, frame, [0, h / 2 + 1, 0], g); box(w + 4, 2, 2, frame, [0, -h / 2 - 1, 0], g);
  box(2, h, 2, frame, [w / 2 + 1, 0, 0], g); box(2, h, 2, frame, [-w / 2 - 1, 0, 0], g);
  const glass = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: res, textureHeight: Math.round(res * h / w), color: 0xdde3ee, clipBias: 0.003 });
  glass.position.z = 0.3; g.add(glass);
  // manchitas del espejo (polvo) para que se lea como vidrio
  const dirt = makeSign(w, h, (ctx, W, H) => {
    for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.04})`; ctx.beginPath(); ctx.arc(Math.random() * W, Math.random() * H, 2 + Math.random() * 10, 0, 7); ctx.fill(); }
  }, { px: 3, basic: true });
  dirt.material.depthWrite = false; dirt.position.z = 0.45; g.add(dirt);
  return { group: g, glass, dirt };
}

// ------------------------------------------------------------------ gimnasio
// opts.mirror: espejo real (cuesta un render extra). opts.bros: lugares para los compas (los crea la toma).
export function setGym(A, { mirror = true, extras = true } = {}) {
  const root = new THREE.Group();
  const w = new VoxelWorld(A.atlas);
  w.fill(-8, -1, -4, 8, -1, 8, 'darkPlanks');                    // piso
  w.fill(-8, 0, -4, 8, 8, -4, 'darkBricks');                     // fondo (espejo)
  w.fill(-8, 0, 8, 8, 8, 8, 'darkBricks');                       // frente
  w.fill(-9, 0, -4, -9, 8, 8, 'darkBricks'); w.fill(9, 0, -4, 9, 8, 8, 'darkBricks');
  w.fill(-9, 9, -4, 9, 9, 8, 'darkWall');                        // techo
  for (const x of [-8, 8]) { w.fill(x, 0, -3, x, 8, -3, 'stoneBricks'); w.fill(x, 0, 7, x, 8, 7, 'stoneBricks'); }
  for (const x of [-4, 0, 4]) w.fill(x, 9, -2, x, 9, 6, 'lampPanel');
  root.add(w.build({ emissiveIntensity: 1.4 }));
  // tapete de hule del área de pesas
  const mat0 = new THREE.Mesh(new THREE.PlaneGeometry(170, 110), stdMat({ color: 0x121216, roughness: 0.95 }));
  mat0.rotation.x = -Math.PI / 2; mat0.position.set(0, 0.06, 6); mat0.receiveShadow = true; root.add(mat0);
  const parts = { root };
  if (mirror) { const mm = makeMirror(A); mm.group.position.set(0, 44, GYM.mirrorZ); root.add(mm.group); parts.mirror = mm; }
  else {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(120, 74), stdMat({ color: 0x20242c, metalness: 0.9, roughness: 0.12, envMapIntensity: 1.2 }));
    pane.position.set(0, 44, GYM.mirrorZ + 0.3); root.add(pane); parts.pane = pane;
  }
  // neón sobre el espejo y en la pared del frente
  const neon = makeNeon('GYM', { w: 46, h: 16, color: [1, 0.18, 0.62] });
  neon.position.set(0, 98, GYM.mirrorZ + 0.6); root.add(neon); parts.neon = neon;
  const neon2 = makeNeon('NO PAIN NO GAIN', { w: 110, h: 14, color: [1, 0.22, 0.55], int: 2.6 });
  neon2.position.set(0, 70, GYM.frontZ - 0.6); neon2.rotation.y = Math.PI; root.add(neon2); parts.neon2 = neon2;
  const neon3 = makeNeon('BEAST MODE', { w: 70, h: 12, color: [0.35, 0.6, 1], int: 2.6 });
  neon3.position.set(-143.4, 66, 40); neon3.rotation.y = Math.PI / 2; root.add(neon3); parts.neon3 = neon3;
  if (extras) {
    // rack de mancuernas (izquierda, contra la pared del fondo)
    const rack = new THREE.Group();
    const steel = mat('steel', { color: 0x2a2d34, metalness: 0.8, roughness: 0.35 });
    box(60, 2, 10, steel, [0, 10, 0], rack); box(60, 2, 10, steel, [0, 20, -2], rack);
    for (const x of [-29, 29]) box(2, 22, 12, steel, [x, 11, -1], rack);
    for (let i = 0; i < 6; i++) {
      const s = 0.8 + i * 0.12;
      const d1 = makeDumbbell({ size: s }); d1.position.set(-24 + i * 9.5, 12.5 + 2.3 * s - 2.3, 0); d1.rotation.y = Math.PI / 2; rack.add(d1);
      const d2 = makeDumbbell({ size: s + 0.3 }); d2.position.set(-24 + i * 9.5, 22.5 + 2.3 * (s + 0.3) - 2.3, -2); d2.rotation.y = Math.PI / 2; rack.add(d2);
    }
    rack.position.set(-90, 0, -36); root.add(rack); parts.rack = rack;
    // banca de press con barra en el soporte (derecha)
    const bench = new THREE.Group();
    const pad = mat('pad', { color: 0x7a1424, roughness: 0.6 });
    box(10, 3, 34, pad, [0, 11, 0], bench); box(2, 10, 2, steel, [0, 5, 12], bench); box(2, 10, 2, steel, [0, 5, -12], bench);
    for (const x of [-14, 14]) box(2, 34, 2, steel, [x, 17, -16], bench);
    const bb = makeBarbell({ len: 70, plates: [9, 9, 7] }); bb.position.set(0, 32, -16); bench.add(bb);
    bench.position.set(96, 0, -12); root.add(bench); parts.bench = bench;
    // discos apilados y una pelota
    for (let i = 0; i < 5; i++) { const p = cyl(9 - i * 0.6, 2.4, mat('bump' + 0x1c1c22, { color: 0x1c1c22, roughness: 0.6 }), 28); p.position.set(118, 1.2 + i * 2.5, 50); root.add(p); }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(11, 24, 16), stdMat({ color: 0x2a64c8, roughness: 0.5 }));
    ball.position.set(-120, 11, 70); ball.castShadow = true; root.add(ball);
  }
  return parts;
}

// Luces del gym: techo frío + contraluz rosa/azul (phonk). Devuelve las luces para animarlas.
export function gymLights(addLights, S, { key = 2.2, pink = 2.6, target = [0, 18, 0] } = {}) {
  return addLights(S, {
    hemi: [0x8a96c8, 0x1a1018, 0.75],
    key: { color: 0xe8f0ff, int: key, pos: [30, 120, 70], target, box: 80 },
    rims: [{ color: 0xff3a9a, int: pink, pos: [-70, 40, -60], target }, { color: 0x4a7aff, int: pink * 0.7, pos: [80, 30, -40], target }],
  });
}

// ------------------------------------------------------------------ recámara (día 2 / día 3)
// La cama va a lo largo de X (cabecera en x = -BED.len/2). Colchón arriba en y = BED.top.
export const BED = { top: 13, len: 44, w: 24, z: 0 };
export function setBedroom(A) {
  const root = new THREE.Group();
  const w = new VoxelWorld(A.atlas);
  w.fill(-6, -1, -3, 6, -1, 6, 'planks');
  w.fill(-6, 0, -3, 6, 6, -3, 'wallMint'); w.fill(-7, 0, -3, -7, 6, 6, 'wallMint'); w.fill(7, 0, -3, 7, 6, 6, 'wallMint');
  w.fill(-6, 0, -2, 6, 0, -2, 'trim');
  w.set(1, 3, -3, 'windowLit'); w.set(2, 3, -3, 'windowLit'); w.set(1, 4, -3, 'windowLit'); w.set(2, 4, -3, 'windowLit');
  root.add(w.build({ emissiveIntensity: 1.6 }));
  const wood = mat('bedwood', { color: 0x5a3a22, roughness: 0.8 });
  const bed = new THREE.Group();
  box(BED.len + 4, 8, BED.w + 2, wood, [0, 4, 0], bed);
  box(BED.len, 4, BED.w, stdMat({ color: 0xf2f0ea, roughness: 0.9 }), [0, 10, 0], bed);
  box(4, 22, BED.w + 2, wood, [-BED.len / 2 - 2, 11, 0], bed);              // cabecera
  box(10, 3, BED.w - 6, stdMat({ color: 0xffffff, roughness: 0.9 }), [-BED.len / 2 + 6, 13.5, 0], bed); // almohada
  const blanket = box(BED.len * 0.62, 1.2, BED.w + 1.5, stdMat({ color: 0x2f5fb8, roughness: 0.95 }), [BED.len * 0.17, 12.6, 0], bed);
  bed.position.set(-40, 0, BED.z - 8); root.add(bed);
  const tapete = new THREE.Mesh(new THREE.PlaneGeometry(70, 40), stdMat({ color: 0xb8443a, roughness: 1 }));
  tapete.rotation.x = -Math.PI / 2; tapete.position.set(-30, 0.08, 26); tapete.receiveShadow = true; root.add(tapete);
  // buró con despertador
  const buro = box(14, 14, 14, wood, [-76, 7, -26], root);
  const clock = makeClock(4.2); clock.position.set(-76, 19.5, -24); clock.rotation.y = 0.5; root.add(clock);
  const bellM = stdMat({ color: 0xd01a1a, metalness: 0.6, roughness: 0.35 });
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(1.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), bellM); b.position.set(s * 3, 4.3, 0); b.rotation.z = -s * 0.5; clock.add(b); }
  // póster motivacional (bíceps) en la pared
  const poster = makeSign(22, 30, (ctx, W, H) => {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a1020'); g.addColorStop(1, '#5a1440'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ff4aa0'; ctx.font = `bold ${W * 0.2}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('DÍA 1', W / 2, H * 0.2);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${W * 0.12}px ${FONT}`; ctx.fillText('NUNCA', W / 2, H * 0.82); ctx.fillText('TE RINDAS', W / 2, H * 0.94);
    ctx.fillStyle = '#e8b08a'; ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.5, W * 0.3, H * 0.15, -0.3, 0, 7); ctx.fill();
  }, { px: 10 });
  poster.position.set(20, 52, -31.6); root.add(poster);
  const shaft = makeLightShaft(40, 120, [1, 0.88, 0.62], 0.28); shaft.position.set(24, 80, -30); shaft.rotation.set(0.62, 0, 0.12); root.add(shaft);
  return { root, bed, clock, blanket, shaft };
}
export function bedroomLights(addLights, S) {
  return addLights(S, {
    hemi: [0xdfe8ff, 0x6a4a34, 1.0],
    key: { color: 0xffe2b8, int: 3.0, pos: [50, 90, -70], target: [-30, 10, 0], box: 90 },
    rims: [{ color: 0xa8c4ff, int: 0.9, pos: [-60, 50, 80], target: [-30, 12, 0] }],
  });
}
