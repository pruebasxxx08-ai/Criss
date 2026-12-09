// Escenarios del meme navideño: salón de clases, pasillo, fachada de la escuela y plaza del pueblo.
// Escala: 1 bloque = 16 unidades, el personaje mide 32. Todos devuelven { group, update(t), ...anclas }.
import * as THREE from 'three';
import { VoxelWorld } from './world.js';
import { mulberry32, smoothstep, clamp } from './util.js';
import {
  makeDesk, makeClock, makeBell, makeDoor, makeChalkText, makeXmasTree, makeGift, makeSnowman,
  makeStringLights, makeLampPost, pixTexture, stdMat, box, makeLightShaft, Snowfall,
} from './xmas.js';

const B = 16;

// ------------------------------------------------------------------ piezas comunes
// Cadena de papel (eslabones de colores) colgando entre puntos
export function makePaperChain(points, { per = 14, sag = 10, seed = 1, colors = [0xd42a33, 0x2a9a48, 0xf0c030, 0x2a6ad0] } = {}) {
  const pos = [];
  for (let s = 0; s < points.length - 1; s++) {
    const a = points[s], b = points[s + 1];
    for (let i = 0; i < per; i++) { const u = (i + 0.5) / per; pos.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]); }
  }
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const im = new THREE.InstancedMesh(new THREE.TorusGeometry(1.1, 0.35, 4, 8), mat, pos.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1.4, 1), p = new THREE.Vector3();
  pos.forEach((pp, i) => { e.set(0, i % 2 ? Math.PI / 2 : 0, 0); q.setFromEuler(e); p.set(...pp); m4.compose(p, q, sc); im.setMatrixAt(i, m4); im.setColorAt(i, new THREE.Color(colors[i % colors.length])); });
  im.castShadow = true;
  return im;
}

// Copos de papel pegados en las ventanas / colgando
let _flakeTex = null;
function flakeTex() {
  return (_flakeTex ||= pixTexture(32, 32, (ctx) => {
    ctx.clearRect(0, 0, 32, 32); ctx.fillStyle = '#ffffff'; ctx.translate(16, 16);
    for (let k = 0; k < 6; k++) { ctx.save(); ctx.rotate(k * Math.PI / 3); ctx.fillRect(-1, 0, 2, 14); ctx.fillRect(-4, 7, 8, 2); ctx.fillRect(-3, 11, 6, 1); ctx.restore(); }
    ctx.fillRect(-3, -3, 6, 6);
  }));
}
export function makePaperFlake(size = 8) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: flakeTex(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 }));
  return m;
}

// Letrero de texto en canvas (plano)
export function makeSign(w, h, draw, { px = 6, emissive = 0, basic = false } = {}) {
  const tex = pixTexture(Math.round(w * px), Math.round(h * px), draw);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  const mat = basic ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: true }) : new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, emissive: emissive ? 0xffffff : 0x000000, emissiveMap: emissive ? tex : null, emissiveIntensity: emissive });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  return m;
}
const FONT = '"Liberation Sans", "DejaVu Sans", Arial, sans-serif';

// Paisaje nevado pintado (se ve por las ventanas)
function winterBackdrop(w, h, { evening = false } = {}) {
  const tex = pixTexture(512, 256, (ctx, W, H) => {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    if (evening) { g.addColorStop(0, '#5a6fa8'); g.addColorStop(0.55, '#f2b48a'); g.addColorStop(1, '#ffe0b8'); }
    else { g.addColorStop(0, '#9fb8d8'); g.addColorStop(0.6, '#e4ecf4'); g.addColorStop(1, '#f6f8fb'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const rng = mulberry32(12);
    // colinas lejanas
    ctx.fillStyle = '#dfe7f0';
    ctx.beginPath(); ctx.moveTo(0, H * 0.62); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, H * 0.6 - Math.sin(x * 0.018) * 18 - Math.sin(x * 0.051) * 7); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    // pinos
    for (let i = 0; i < 40; i++) {
      const x = rng() * W, y = H * (0.6 + rng() * 0.12), s = 10 + rng() * 22;
      ctx.fillStyle = `rgb(${40 + rng() * 20},${70 + rng() * 25},${66 + rng() * 20})`;
      ctx.beginPath(); ctx.moveTo(x, y - s * 2); ctx.lineTo(x - s * 0.6, y); ctx.lineTo(x + s * 0.6, y); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.moveTo(x, y - s * 2); ctx.lineTo(x - s * 0.22, y - s * 1.3); ctx.lineTo(x + s * 0.22, y - s * 1.3); ctx.fill();
    }
    // casitas con techos nevados
    for (let i = 0; i < 9; i++) {
      const x = 20 + i * 56 + rng() * 20, y = H * 0.74 + rng() * 10, w2 = 30 + rng() * 16, h2 = 18 + rng() * 10;
      ctx.fillStyle = ['#b8564a', '#c9a27a', '#8a6a5a', '#d8c8b0'][i % 4]; ctx.fillRect(x, y - h2, w2, h2);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x - 4, y - h2); ctx.lineTo(x + w2 / 2, y - h2 - 12); ctx.lineTo(x + w2 + 4, y - h2); ctx.fill();
      ctx.fillStyle = evening ? '#ffd27a' : '#6a88a8'; ctx.fillRect(x + 6, y - h2 + 5, 6, 6); ctx.fillRect(x + w2 - 12, y - h2 + 5, 6, 6);
    }
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, H * 0.8, W, H * 0.2);
  });
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.15, 1.15, 1.18), fog: false }));
  return m;
}

// ==================================================================== SALÓN DE CLASES
// Interior: x ∈ [-96, 96], z ∈ [-80, 96], piso y=0, techo y=80. Los alumnos miran a +Z (pizarrón en z=96).
// Ventanas en la pared x=96. Puerta en la pared x=-96 (z 48..80).
export const CLASS = {
  cols: [-52, 4, 60], rows: [-44, -6, 32],
  hero: [60, -44], // asiento del héroe: fila de atrás junto a la ventana
  clock: [0, 63, 94.6], bell: [-60, 64, 94.4], doorZ: [48, 80],
  teacher: [-30, 0, 74],
};
export function setClassroom(A, { kids = true } = {}) {
  const g = new THREE.Group();
  const W = new VoxelWorld(A.atlas);
  W.fill(-6, -1, -5, 5, -1, 5, 'tileFloor');
  const wall = (x, y) => (y === 0 ? 'wallMint' : 'wallCream');
  W.fill(-7, 0, -6, 6, 4, -6, wall); W.fill(-7, 0, 6, 6, 4, 6, wall);
  W.fill(-7, 0, -6, -7, 4, 6, wall); W.fill(6, 0, -6, 6, 4, 6, wall);
  W.fill(-7, 5, -6, 6, 5, 6, 'trim');
  for (const x of [-5, -1, 3]) for (const z of [-4, 0, 4]) W.set(x, 5, z, 'lampPanel');
  W.fill(-4, 1, 6, 3, 2, 6, 'chalkboard');
  W.fill(-5, 0, 6, 4, 0, 6, 'darkPlanks'); // repisa/zoclo bajo el pizarrón
  // puerta (pared izquierda) y ventanas (pared derecha)
  for (let y = 0; y <= 2; y++) for (const z of [3, 4]) W.set(-7, y, z, null);
  const WIN = [[-4, -3], [-1, 0], [2, 3]];
  for (const [z0, z1] of WIN) for (let y = 1; y <= 3; y++) for (let z = z0; z <= z1; z++) W.set(6, y, z, null);
  const room = W.build({ roughness: 0.88, emissiveIntensity: 1.6 });
  g.add(room);

  // ---- ventanas: marcos, vidrio, copos de papel, paisaje y nieve afuera
  const trimM = stdMat({ color: 0xf2efe8, roughness: 0.6 });
  const glassM = new THREE.MeshStandardMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.1, depthWrite: false });
  for (const [z0, z1] of WIN) {
    const za = z0 * B, zb = (z1 + 1) * B, zc = (za + zb) / 2, L = zb - za;
    box(3, 2, L + 2, trimM, [97, 16, zc], g); box(3, 2, L + 2, trimM, [97, 64, zc], g);
    box(3, 48, 2, trimM, [97, 40, za], g); box(3, 48, 2, trimM, [97, 40, zb], g);
    box(2, 1.4, L, trimM, [98, 44, zc], g);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(L, 48), glassM); gl.rotation.y = -Math.PI / 2; gl.position.set(99, 40, zc); g.add(gl);
    const rng = mulberry32(z0 + 50);
    for (let k = 0; k < 3; k++) { const f = makePaperFlake(5 + rng() * 4); f.rotation.y = -Math.PI / 2; f.rotation.x = rng() * 3; f.position.set(97.6, 22 + rng() * 38, za + 4 + rng() * (L - 8)); g.add(f); }
  }
  const back = winterBackdrop(1400, 520); back.rotation.y = -Math.PI / 2; back.position.set(420, 120, 0); g.add(back);
  const snowOut = new Snowfall({ n: 260, seed: 3, box: [[112, 0, -140], [330, 170, 150]], size: [1.2, 2.6], speed: [9, 16], wind: [-2, 0, 3], intensity: 1.15 });
  g.add(snowOut.obj);

  // ---- pizarrón con texto de gis
  const chalk = makeChalkText(124, 30, [
    { text: 'ÚLTIMO DÍA', x: 0.5, y: 0.15, size: 4.8, bold: true, align: 'center' },
    { text: 'DE CLASES', x: 0.5, y: 0.37, size: 4.8, bold: true, align: 'center' },
    { text: 'Tarea para vacaciones:', x: 0.5, y: 0.62, size: 3.0, align: 'center' },
    { text: 'págs. 1 a la 500  :)', x: 0.5, y: 0.83, size: 3.4, align: 'center', color: 'rgba(255,190,190,0.95)' },
    { text: '¡Felices', x: 0.17, y: 0.3, size: 3.6, align: 'center', color: 'rgba(200,255,200,0.95)', rot: -6 },
    { text: 'fiestas!', x: 0.17, y: 0.55, size: 3.6, align: 'center', color: 'rgba(200,255,200,0.95)', rot: -6 },
    { text: '2x + 5 = 15', x: 0.83, y: 0.32, size: 3.2, align: 'center' },
    { text: 'x = ¿vacaciones?', x: 0.83, y: 0.62, size: 2.8, align: 'center', color: 'rgba(200,240,255,0.95)' },
  ]);
  chalk.rotation.y = Math.PI; chalk.position.set(0, 32, 95.7); g.add(chalk);
  box(130, 1.6, 2.4, stdMat({ color: 0x8a6a48 }), [0, 15.4, 94.6], g); // bandeja de gises
  box(3, 0.8, 0.8, stdMat({ color: 0xffffff }), [-20, 16.6, 94.4], g);

  // ---- reloj y timbre
  const clock = makeClock(7.5); clock.rotation.y = Math.PI; clock.position.set(...CLASS.clock); g.add(clock);
  const bell = makeBell(5.2); bell.rotation.y = Math.PI; bell.position.set(...CLASS.bell); g.add(bell);

  // ---- puerta
  const door = makeDoor(32, 48); door.rotation.y = Math.PI / 2; door.position.set(-104, 0, 80); g.add(door);
  const sign = makeSign(22, 7, (ctx, W2, H2) => { ctx.fillStyle = '#1f3d6a'; ctx.fillRect(0, 0, W2, H2); ctx.fillStyle = '#fff'; ctx.font = `bold ${H2 * 0.55}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SALÓN 3-B', W2 / 2, H2 / 2); });
  sign.rotation.y = Math.PI / 2; sign.position.set(-95.6, 56, 64); g.add(sign);

  // ---- escritorio del maestro
  const wood = stdMat({ color: 0x6a4426, roughness: 0.7 });
  box(34, 2, 16, wood, [-34, 19, 70], g); box(32, 17, 1.2, wood, [-34, 9, 62.5], g);
  box(1.6, 18, 14, wood, [-50, 9, 70], g); box(1.6, 18, 14, wood, [-18, 9, 70], g);
  const apple = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 8), stdMat({ color: 0xc81e24, roughness: 0.35 })); apple.position.set(-24, 21.8, 66); apple.castShadow = true; g.add(apple);
  box(0.4, 1.2, 0.4, stdMat({ color: 0x4a2a10 }), [-24, 23.8, 66], g);
  box(10, 3, 7, stdMat({ color: 0x2a5caa }), [-40, 21.5, 70], g); box(9, 2, 6.5, stdMat({ color: 0xd0a030 }), [-40, 24, 70], g);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.4, 3.6, 12), stdMat({ color: 0xf4f0e8, roughness: 0.4 })); mug.position.set(-29, 21.8, 72); g.add(mug);

  // ---- pupitres
  const desks = [];
  CLASS.rows.forEach((z, r) => CLASS.cols.forEach((x, c) => {
    const d = makeDesk({ seed: r * 3 + c + 1 }); d.position.set(x, 0, z); g.add(d); desks.push(d);
  }));

  // ---- decoración navideña
  const chainBack = makePaperChain([[-92, 74, -78], [-46, 74, -78], [0, 74, -78], [46, 74, -78], [92, 74, -78]], { per: 16, sag: 9, seed: 2 });
  g.add(chainBack);
  const chainL = makePaperChain([[-94, 74, -76], [-94, 74, -20], [-94, 74, 36], [-94, 74, 92]], { per: 16, sag: 8, seed: 3 });
  g.add(chainL);
  const lightsBoard = makeStringLights([[-70, 58, 94], [-35, 58, 94], [0, 58, 94], [35, 58, 94], [70, 58, 94]], { per: 9, sag: 6, size: 1.2, seed: 4 });
  g.add(lightsBoard);
  const lightsWin = makeStringLights([[94, 76, -78], [94, 76, -30], [94, 76, 18], [94, 76, 66]], { per: 10, sag: 7, size: 1.2, seed: 6 });
  g.add(lightsWin);
  const tree = makeXmasTree(A, { height: 54, seed: 4, snow: false, lights: 46, ornaments: 22 });
  tree.position.set(76, 0, 76); g.add(tree);
  [[66, 0, 66, 0], [82, 0, 64, 1], [72, 0, 86, 2]].forEach(([x, y, z, i]) => { const p = makeGift([7, 6, 7], i); p.position.set(x, y, z); p.rotation.y = i; g.add(p); });
  const banner = makeSign(84, 12, (ctx, W2, H2) => {
    ctx.clearRect(0, 0, W2, H2);
    const txt = 'FELIZ NAVIDAD'; const n = txt.length; const cw = W2 / n;
    for (let i = 0; i < n; i++) {
      if (txt[i] === ' ') continue;
      ctx.fillStyle = ['#c81e2a', '#1f7a3a', '#e0a820'][i % 3];
      ctx.beginPath(); ctx.moveTo(i * cw + 2, 4); ctx.lineTo((i + 1) * cw - 2, 4); ctx.lineTo((i + 0.5) * cw, H2 - 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `bold ${cw * 0.62}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt[i], (i + 0.5) * cw, H2 * 0.36);
    }
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(0, 2, W2, 3);
  });
  banner.position.set(0, 62, -79.4); g.add(banner);
  // calendario junto a la puerta
  const cal = makeSign(18, 22, (ctx, W2, H2) => {
    ctx.fillStyle = '#fbfaf6'; ctx.fillRect(0, 0, W2, H2);
    ctx.fillStyle = '#c81e2a'; ctx.fillRect(0, 0, W2, H2 * 0.2);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${H2 * 0.11}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('DICIEMBRE', W2 / 2, H2 * 0.1);
    const cw = W2 / 7, ch = (H2 * 0.78) / 5;
    for (let d = 1; d <= 31; d++) {
      const c = (d + 0) % 7, r = Math.floor((d + 0) / 7), x = c * cw, y = H2 * 0.21 + r * ch;
      if (r > 4) continue;
      ctx.fillStyle = '#333'; ctx.font = `${ch * 0.42}px ${FONT}`; ctx.fillText(String(d), x + cw / 2, y + ch / 2);
      if (d < 19) { ctx.strokeStyle = '#d02020'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + cw - 3, y + ch - 3); ctx.moveTo(x + cw - 3, y + 3); ctx.lineTo(x + 3, y + ch - 3); ctx.stroke(); }
      if (d === 19) { ctx.strokeStyle = '#1f9a3a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + cw / 2, y + ch / 2, ch * 0.45, 0, 6.3); ctx.stroke(); }
    }
  });
  cal.rotation.y = Math.PI / 2; cal.position.set(-95.6, 40, 22); g.add(cal);
  // dibujos de los niños en la pared trasera
  const rngD = mulberry32(31);
  for (let i = 0; i < 6; i++) {
    const p = makeSign(14, 11, (ctx, W2, H2) => {
      ctx.fillStyle = '#fffdf6'; ctx.fillRect(0, 0, W2, H2);
      const kind = i % 3;
      if (kind === 0) { ctx.fillStyle = '#2a8a3a'; ctx.beginPath(); ctx.moveTo(W2 / 2, 8); ctx.lineTo(W2 * 0.2, H2 - 12); ctx.lineTo(W2 * 0.8, H2 - 12); ctx.fill(); ctx.fillStyle = '#f0c030'; ctx.fillRect(W2 / 2 - 4, 3, 8, 8); ctx.fillStyle = '#7a4a2a'; ctx.fillRect(W2 / 2 - 4, H2 - 12, 8, 8); }
      else if (kind === 1) { ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#555'; ctx.lineWidth = 2; for (const [y, r] of [[H2 * 0.72, 16], [H2 * 0.42, 12], [H2 * 0.2, 9]]) { ctx.beginPath(); ctx.arc(W2 / 2, y, r, 0, 6.3); ctx.fill(); ctx.stroke(); } ctx.fillStyle = '#f07a18'; ctx.fillRect(W2 / 2, H2 * 0.2, 8, 3); }
      else { ctx.fillStyle = '#c81e2a'; ctx.fillRect(W2 * 0.25, H2 * 0.3, W2 * 0.5, H2 * 0.5); ctx.fillStyle = '#f0c030'; ctx.fillRect(W2 * 0.47, H2 * 0.3, W2 * 0.06, H2 * 0.5); ctx.fillRect(W2 * 0.25, H2 * 0.52, W2 * 0.5, H2 * 0.06); }
    }, { px: 5 });
    p.position.set(-70 + i * 28 + (rngD() - 0.5) * 4, 40 + (rngD() - 0.5) * 6, -79.5); p.rotation.z = (rngD() - 0.5) * 0.15; g.add(p);
  }
  // póster irónico junto a la puerta
  const poster = makeSign(16, 20, (ctx, W2, H2) => { ctx.fillStyle = '#f6e27a'; ctx.fillRect(0, 0, W2, H2); ctx.fillStyle = '#c81e2a'; ctx.font = `bold ${H2 * 0.13}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('NO CORRER', W2 / 2, H2 * 0.3); ctx.fillText('EN LOS', W2 / 2, H2 * 0.5); ctx.fillText('PASILLOS', W2 / 2, H2 * 0.7); });
  poster.rotation.y = Math.PI / 2; poster.position.set(-95.6, 40, 2); g.add(poster);

  // ---- luz que entra por las ventanas (haces)
  const shafts = [];
  for (const [z0, z1] of WIN) {
    const sh = makeLightShaft(34, 150, [1, 0.9, 0.75], 0.07);
    sh.position.set(94, 64, (z0 + z1 + 1) * B / 2); sh.rotation.set(0, Math.PI / 2, -1.0); g.add(sh); shafts.push(sh);
  }

  return {
    group: g, room, desks, clock, bell, door, tree, snowOut, shafts, lights: [lightsBoard, lightsWin],
    update(t, { snowScale = 1, lightsOn = 1 } = {}) {
      snowOut.update(t, 1, snowScale);
      lightsBoard.userData.update(t, lightsOn); lightsWin.userData.update(t + 3, lightsOn);
      tree.userData.update(t, lightsOn);
    },
  };
}
// Luces estándar del salón (tarde nublada que entra por las ventanas + lámparas del techo)
export function classroomLights(addLights, S, { key = 2.2, warm = 1 } = {}) {
  return addLights(S, {
    hemi: [0xd6e2ff, 0x6a5a48, 0.55],
    key: { color: 0xffe4c4, int: key, pos: [420, 260, -170], target: [0, 0, 0], box: 170, far: 1200, shadowSize: 2048, bias: -0.0006, normalBias: 0.6, radius: 3 },
    rims: [{ color: 0xffe6c8, int: 0.25 * warm, pos: [-60, 300, 40], target: [0, 0, 0] }],
    points: [{ color: 0xffd8a8, int: 90 * warm, pos: [-50, 72, 20], dist: 260, decay: 1.2 }, { color: 0xffe0b8, int: 80 * warm, pos: [40, 72, -40], dist: 260, decay: 1.2 }],
  });
}

// ==================================================================== PASILLO
// Corre a lo largo de -Z: de la puerta del salón (z≈0) a la salida principal (z = -480).
export const HALL = { length: 480, exitZ: -480, width: 96 };
export function setHallway(A) {
  const g = new THREE.Group();
  const W = new VoxelWorld(A.atlas);
  const z0 = -30, z1 = 3;
  W.fill(-3, -1, z0, 2, -1, z1, 'tileFloor');
  for (const x of [-4, 3]) {
    W.fill(x, 0, z0, x, 2, z1, 'locker');
    W.fill(x, 3, z0, x, 4, z1, 'wallCream');
  }
  W.fill(-4, 5, z0, 3, 5, z1, 'trim');
  for (let z = z0 + 1; z <= z1; z += 4) { W.set(-1, 5, z, 'lampPanel'); W.set(0, 5, z, 'lampPanel'); }
  // puertas de salones a los lados (madera oscura, con ventanita)
  for (const z of [-6, -14, -22]) for (const x of [-4, 3]) { W.fill(x, 0, z, x, 2, z + 1, 'darkPlanks'); W.set(x, 2, z, 'window'); }
  for (let y = 0; y <= 2; y++) for (const z of [0, 1]) W.set(-4, y, z, null); // puerta del salón del héroe (z 0..32)
  // pared del fondo con la salida (puerta doble), y pared de atrás
  W.fill(-4, 0, z0 - 1, 3, 4, z0 - 1, 'bricksRed');
  for (let y = 0; y <= 2; y++) for (const x of [-1, 0]) W.set(x, y, z0 - 1, null);
  W.fill(-4, 0, z1 + 1, 3, 4, z1 + 1, 'wallCream');
  g.add(W.build({ roughness: 0.8, emissiveIntensity: 1.7 }));
  // salida: luz blanca-dorada detrás de las puertas
  const exitZ = (z0 - 1) * B;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(80, 70), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.7, 2.0), toneMapped: false }));
  glow.position.set(0, 30, exitZ - 6); g.add(glow);
  const dL = makeDoor(16, 47), dR = makeDoor(16, 47);
  dL.position.set(-16, 0, exitZ + 8); dR.rotation.y = Math.PI; dR.position.set(16, 0, exitZ + 8);
  g.add(dL); g.add(dR);
  const exitSign = makeSign(20, 6, (ctx, W2, H2) => { ctx.fillStyle = '#1a7a3a'; ctx.fillRect(0, 0, W2, H2); ctx.fillStyle = '#fff'; ctx.font = `bold ${H2 * 0.6}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SALIDA', W2 / 2, H2 / 2); }, { emissive: 1.2 });
  exitSign.position.set(0, 58, exitZ + 16.6); g.add(exitSign);
  // decoración: cadenas de papel en zigzag por el techo, luces sobre los casilleros, copos colgando
  const zig = [];
  for (let z = z1 * B; z > exitZ + 20; z -= 40) zig.push([((zig.length % 2) ? 44 : -44), 76, z]);
  g.add(makePaperChain(zig, { per: 14, sag: 8, seed: 7 }));
  const lightL = makeStringLights([[-46, 50, 40], [-46, 50, -140], [-46, 50, -320], [-46, 50, -470]], { per: 26, sag: 5, size: 1.2, seed: 8 });
  const lightR = makeStringLights([[46, 50, 40], [46, 50, -140], [46, 50, -320], [46, 50, -470]], { per: 26, sag: 5, size: 1.2, seed: 9 });
  g.add(lightL); g.add(lightR);
  const rng = mulberry32(5);
  for (let i = 0; i < 22; i++) { const f = makePaperFlake(6 + rng() * 4); f.position.set((rng() - 0.5) * 70, 58 + rng() * 14, 30 - rng() * 480); f.rotation.y = rng() * 3; g.add(f); }
  // coronas en las puertas
  const wreathM = stdMat({ color: 0x1f5a2c, roughness: 0.9 });
  for (const z of [-6, -14, -22]) for (const x of [-4, 3]) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(4, 1.3, 6, 16), wreathM);
    w.position.set(x < 0 ? -47.5 : 47.5, 30, z * B + 16); w.rotation.y = Math.PI / 2; g.add(w);
    box(1.2, 2.2, 2.2, stdMat({ color: 0xc81e2a }), [x < 0 ? -47.2 : 47.2, 26, z * B + 16], g);
  }
  return {
    group: g, exitZ, doors: [dL, dR], glow,
    update(t, { lightsOn = 1 } = {}) { lightL.userData.update(t, lightsOn); lightR.userData.update(t + 1.3, lightsOn); },
  };
}
export function hallwayLights(addLights, S) {
  return addLights(S, {
    hemi: [0xfff4e0, 0x6a5a48, 0.6],
    key: { color: 0xfff0d8, int: 1.2, pos: [60, 300, 80], target: [0, 0, -60], box: 200, far: 900 },
    points: [{ color: 0xffe2b8, int: 70, pos: [0, 70, -40], dist: 240, decay: 1.2 }, { color: 0xffe2b8, int: 70, pos: [0, 70, -220], dist: 240, decay: 1.2 }, { color: 0xffe2b8, int: 70, pos: [0, 70, -400], dist: 240, decay: 1.2 }],
  });
}

// ==================================================================== FACHADA DE LA ESCUELA (atardecer)
// La fachada mira a +Z en z=0. Puerta principal en x ∈ [-16, 16].
export function setSchoolFront(A) {
  const g = new THREE.Group();
  const W = new VoxelWorld(A.atlas);
  // edificio
  W.fill(-14, 0, -8, 13, 6, -1, 'bricksRed');
  W.fill(-15, 7, -9, 14, 7, 0, 'roofSnow');
  for (let x = -14; x <= 13; x++) { W.set(x, 6, 0, 'bricksSnow'); }
  // ventanas iluminadas
  for (const y of [1, 4]) for (let x = -13; x <= 12; x += 3) { if (Math.abs(x + 0.5) < 3 && y === 1) continue; W.set(x, y, -1, 'windowLit'); W.set(x + 1, y, -1, 'windowLit'); }
  // entrada
  for (let y = 0; y <= 2; y++) for (const x of [-1, 0]) for (let z = -3; z <= -1; z++) W.set(x, y, z, null); // vestíbulo
  W.fill(-3, 3, 0, 2, 3, 0, 'bricksSnow');
  W.fill(-3, 0, 0, -3, 2, 0, 'stoneBricks'); W.fill(2, 0, 0, 2, 2, 0, 'stoneBricks');
  // suelo nevado y escalones
  W.fill(-40, -1, -12, 40, -1, 40, 'snowGrass');
  W.fill(-40, -2, -12, 40, -2, 40, 'dirt');
  box(96, 3, 34, stdMat({ color: 0xb8b2a6, roughness: 0.85 }), [0, 1.5, 17], g, true);  // escalón bajo
  // pinos nevados
  const pine = (x, z, h) => { W.fill(x, 0, z, x, 1, z, 'log'); for (let y = 2; y < h; y++) { const r = Math.max(0, Math.round((h - y) * 0.45)); for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) if (Math.abs(dx) + Math.abs(dz) <= r + 0.5) W.set(x + dx, y, z + dz, (y % 2 === 0 && Math.abs(dx) + Math.abs(dz) === r) ? 'pineSnow' : 'pine'); } W.set(x, h, z, 'pineSnow'); };
  pine(-10, 6, 9); pine(10, 7, 8); pine(-18, 12, 10); pine(19, 13, 9); pine(-26, 4, 11); pine(26, 3, 10);
  g.add(W.build({ roughness: 0.9, emissiveIntensity: 1.8 }));
  // interior iluminado detrás de la puerta (luz cálida)
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(40, 50), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.4, 1.6), toneMapped: false }));
  glow.position.set(0, 24, -46); g.add(glow);
  const dL = makeDoor(16, 47), dR = makeDoor(16, 47);
  dL.position.set(-16, 0, -8); dR.rotation.y = Math.PI; dR.position.set(16, 0, -8);
  g.add(dL); g.add(dR);
  // letrero
  const sign = makeSign(64, 11, (ctx, W2, H2) => { ctx.fillStyle = '#f4efe2'; ctx.fillRect(0, 0, W2, H2); ctx.strokeStyle = '#2a3a5a'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, W2 - 4, H2 - 4); ctx.fillStyle = '#1f3d6a'; ctx.font = `bold ${H2 * 0.5}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ESCUELA PRIMARIA', W2 / 2, H2 / 2 + 1); });
  sign.position.set(0, 72, 1.2); g.add(sign);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(6, 2, 8, 20), stdMat({ color: 0x1f5a2c, roughness: 0.9 })); wreath.position.set(0, 55, 1.5); g.add(wreath);
  box(3, 3, 2, stdMat({ color: 0xc81e2a }), [0, 49.5, 2.2], g);
  // carámbanos bajo el techo
  const ice = new THREE.MeshStandardMaterial({ color: 0xdff4ff, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.85, emissive: 0x203040 });
  const rng = mulberry32(8);
  for (let x = -230; x < 220; x += 7 + rng() * 6) { const h = 3 + rng() * 8; const c = new THREE.Mesh(new THREE.ConeGeometry(0.9, h, 5), ice); c.rotation.x = Math.PI; c.position.set(x, 112 - h / 2, 1); g.add(c); }
  // luces en el borde del techo
  const eave = makeStringLights([[-236, 110, 2], [-120, 110, 2], [0, 110, 2], [120, 110, 2], [226, 110, 2]], { per: 22, sag: 4, size: 1.6, seed: 11 });
  g.add(eave);
  return {
    group: g, doors: [dL, dR], glow,
    update(t) { eave.userData.update(t, 1); },
  };
}

// ==================================================================== PLAZA DEL PUEBLO (hora azul)
// Árbol gigante en (0,0,-64). Pista de hielo frente al árbol: x ∈ [-56, 56], z ∈ [-16, 80].
export const PLAZA = { tree: [0, 0, -64], dance: [0, 0, 20] };
export function setTownSquare(A, { treeHeight = 150 } = {}) {
  const g = new THREE.Group();
  const W = new VoxelWorld(A.atlas);
  const rng = mulberry32(21);
  W.fill(-40, -1, -44, 40, -1, 30, 'snowGrass');
  W.fill(-40, -2, -44, 40, -2, 30, 'dirt');
  // casas alrededor
  const house = (x0, z0, wx, wz, h) => {
    W.fill(x0, 0, z0, x0 + wx - 1, h, z0 + wz - 1, 'plaster');
    for (const [x, z] of [[x0, z0], [x0 + wx - 1, z0], [x0, z0 + wz - 1], [x0 + wx - 1, z0 + wz - 1]]) W.fill(x, 0, z, x, h, z, 'log');
    for (let x = x0; x < x0 + wx; x++) { W.set(x, h, z0, 'log'); W.set(x, h, z0 + wz - 1, 'log'); }
    for (let z = z0; z < z0 + wz; z++) { W.set(x0, h, z, 'log'); W.set(x0 + wx - 1, h, z, 'log'); }
    for (let y = 1; y < h; y += 3) {
      for (let x = x0 + 1; x < x0 + wx - 1; x += 2) { W.set(x, y, z0, rng() < 0.75 ? 'windowLit' : 'window'); W.set(x, y, z0 + wz - 1, rng() < 0.75 ? 'windowLit' : 'window'); }
      for (let z = z0 + 1; z < z0 + wz - 1; z += 2) { W.set(x0, y, z, rng() < 0.75 ? 'windowLit' : 'window'); W.set(x0 + wx - 1, y, z, rng() < 0.75 ? 'windowLit' : 'window'); }
    }
    const half = Math.ceil(wz / 2);
    for (let i = 0; i <= half; i++) {
      const y = h + 1 + i;
      W.fill(x0 - 1, y, z0 - 1 + i, x0 + wx, y, z0 - 1 + i, 'roofSnow'); W.fill(x0 - 1, y, z0 + wz - i, x0 + wx, y, z0 + wz - i, 'roofSnow');
      if (i < half) { W.fill(x0, y, z0 + i, x0, y, z0 + wz - 1 - i, 'plaster'); W.fill(x0 + wx - 1, y, z0 + i, x0 + wx - 1, y, z0 + wz - 1 - i, 'plaster'); }
    }
  };
  // fila del fondo (detrás del árbol) y laterales
  house(-34, -42, 9, 7, 6); house(-23, -43, 8, 8, 8); house(-12, -42, 9, 7, 5); house(0, -43, 8, 8, 7); house(11, -42, 9, 7, 6); house(23, -43, 9, 8, 8);
  house(-38, -28, 7, 9, 6); house(-38, -15, 7, 8, 7); house(-38, -3, 7, 9, 5); house(-38, 10, 7, 8, 6);
  house(32, -28, 7, 9, 7); house(32, -15, 7, 8, 5); house(32, -3, 7, 9, 6); house(32, 10, 7, 8, 7);
  house(-30, 22, 9, 7, 6); house(-14, 23, 8, 7, 5); house(6, 22, 9, 7, 6); house(20, 23, 8, 7, 7);
  // banquitas y jardineras
  for (const [x, z] of [[-14, -2], [13, -2], [-14, 8], [13, 8]]) { W.fill(x, 0, z, x + 1, 0, z, 'darkPlanks'); }
  g.add(W.build({ roughness: 0.92, emissiveIntensity: 1.9 }));
  // pista de hielo (brillante)
  const I = new VoxelWorld(A.atlas);
  I.fill(-4, -1, -1, 3, -1, 4, 'ice');
  const ice = I.build({ roughness: 0.3 });
  ice.position.y = 0.05; ice.material[0].metalness = 0.1; ice.material[0].envMapIntensity = 1.0;
  g.add(ice);
  // árbol gigante
  const tree = makeXmasTree(A, { height: treeHeight, seed: 9, snow: true, lights: 260, ornaments: 120 });
  tree.position.set(...PLAZA.tree); g.add(tree);
  const gifts = [];
  [[-30, -44, 0, 10], [24, -40, 1, 9], [-12, -30, 2, 8], [16, -28, 3, 11], [-40, -58, 4, 9], [38, -56, 5, 10], [2, -26, 1, 7]].forEach(([x, z, i, s]) => {
    const p = makeGift([s, s * 0.85, s], i); p.position.set(x, 0, z); p.rotation.y = i * 0.7; g.add(p); gifts.push(p);
  });
  // faroles y luces colgantes desde la punta del árbol
  const lamps = [];
  const lampPos = [[-72, -8], [72, -8], [-72, 56], [72, 56], [-110, -70], [110, -70]];
  lampPos.forEach(([x, z], i) => { const l = makeLampPost(44); l.position.set(x, 0, z); g.add(l); lamps.push(l); if (i >= 2) l.userData.light.intensity = 0; });
  const top = [PLAZA.tree[0], PLAZA.tree[1] + treeHeight * 0.92, PLAZA.tree[2]];
  const strands = [];
  for (const [x, z] of lampPos.slice(0, 4)) { const s = makeStringLights([top, [x, 50, z]], { per: 30, sag: 14, size: 1.5, seed: x + z }); g.add(s); strands.push(s); }
  // luces en los aleros de las casas del fondo
  for (const [x0, x1, z] of [[-560, -400, -656], [-380, -190, -672], [-190, -30, -656], [0, 130, -672], [176, 320, -656], [368, 530, -672]]) {
    const s = makeStringLights([[x0, 100, z + 4], [(x0 + x1) / 2, 100, z + 4], [x1, 100, z + 4]], { per: 10, sag: 4, size: 1.8, seed: x0 }); s.position.y = -6; g.add(s); strands.push(s);
  }
  const snowman = makeSnowman(1.0); snowman.position.set(-64, 0, 24); snowman.rotation.y = 0.6; g.add(snowman);
  return {
    group: g, tree, gifts, lamps, strands, snowman, ice,
    update(t, { treeOn = 0, wave = null, strandsOn = 1 } = {}) {
      tree.userData.update(t, treeOn, wave);
      strands.forEach((s, i) => s.userData.update(t + i * 0.7, strandsOn));
    },
  };
}
export function plazaLights(addLights, S, { moon = 1.3, warm = 1 } = {}) {
  return addLights(S, {
    hemi: [0x6a7ec0, 0x2a2430, 0.8],
    key: { color: 0xa8b8ff, int: moon, pos: [-220, 320, 260], target: [0, 0, -20], box: 220, far: 1400, shadowSize: 2048, bias: -0.0005, normalBias: 0.6, radius: 3 },
    rims: [{ color: 0xffb070, int: 1.1 * warm, pos: [160, 270, -320], target: [0, 20, 30] }, { color: 0x9ab8ff, int: 0.9, pos: [-200, 310, -380], target: [0, 20, 30] }, { color: 0xffd4a8, int: 0.6 * warm, pos: [40, 140, 420], target: [0, 24, 30] }],
  });
}
// Mapa de entorno de anochecer (para reflejos del hielo y los adornos)
let _envDusk = null;
export function envDusk(renderer) {
  if (_envDusk) return _envDusk;
  const s = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; void main(){ vec3 d = normalize(vP);
      vec3 top = vec3(0.04,0.06,0.16), hor = vec3(0.32,0.24,0.34), bot = vec3(0.10,0.11,0.16);
      vec3 c = d.y > 0.0 ? mix(hor, top, pow(d.y, 0.5)) : mix(hor, bot, pow(-d.y, 0.4));
      c += vec3(0.9,0.5,0.3) * pow(max(dot(d, normalize(vec3(0.0,0.1,-1.0))),0.0), 4.0) * 0.35;
      for (int i = 0; i < 9; i++) { float a = float(i) * 0.7; vec3 L = normalize(vec3(sin(a*2.3), 0.12 + 0.1*sin(a*1.7), cos(a*2.3)));
        c += mix(vec3(1.0,0.7,0.35), vec3(0.6,1.0,0.6), fract(a)) * pow(max(dot(d, L), 0.0), 900.0) * 6.0; }
      gl_FragColor = vec4(c, 1.0); }`,
  });
  s.background = new THREE.Color(0x101420);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 48, 24), mat));
  const pm = new THREE.PMREMGenerator(renderer);
  _envDusk = pm.fromScene(s, 0.02, 0.1, 500).texture;
  pm.dispose();
  return _envDusk;
}
