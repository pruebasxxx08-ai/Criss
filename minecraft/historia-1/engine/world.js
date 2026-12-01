// Todos los lugares de la historia: granja, escuela, mansión, cuarto, sótano y mina.
import * as THREE from './three.module.js';
import { Blocks, Plants, plant, rnd, setSeed, texFromCanvas, canvas, px, blockMats } from './blocks.js';

export function buildWorld(scene) {
  const W = {};
  setSeed(42);
  // ---------------------------------------------------------- terreno exterior
  const ground = new Blocks('ground');
  for (let x = -80; x <= 62; x++) for (let z = -44; z <= 52; z++) {
    if (z >= -19 && z <= -16) { ground.set(x, -1, z, 'water'); ground.set(x, -2, z, 'sand'); continue; }
    if (z === -20 || z === -15) { ground.set(x, -1, z, 'sand'); continue; }
    ground.set(x, -1, z, 'grass');
  }
  // camino principal y caminitos
  for (let x = -62; x <= 50; x++) for (let z = 14; z <= 15; z++) ground.set(x, -1, z, 'gravel');
  for (let z = 2; z <= 13; z++) { ground.set(-11, -1, z, 'gravel'); ground.set(-10, -1, z, 'gravel'); }
  // campo de papas
  for (let x = 2; x <= 12; x++) for (let z = -10; z <= 0; z++) ground.set(x, -1, z, z === -5 ? 'water' : 'farmland');
  scene.add(ground.build()); W.ground = ground;

  const deco = new THREE.Group(); scene.add(deco); const plants = new Plants();
  for (let x = 2; x <= 12; x++) for (let z = -10; z <= 0; z++) if (z !== -5) plants.add('potato', x, z, -0.05, 0.75);
  // cerca del campo (atrás y a la izquierda)
  const fence = new THREE.MeshLambertMaterial({ map: blockMats('planks')[0].map });
  function post(x, z, h = 1.5) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.25, h, 0.25), fence); m.position.set(x + 0.5, h / 2, z + 0.5); deco.add(m); return m; }
  function rail(x0, z0, x1, z1) {
    for (const y of [0.45, 1.05]) {
      const l = Math.hypot(x1 - x0, z1 - z0); const m = new THREE.Mesh(new THREE.BoxGeometry(l, 0.15, 0.12), fence);
      m.position.set((x0 + x1) / 2 + 0.5, y, (z0 + z1) / 2 + 0.5); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); deco.add(m);
    }
  }
  for (let x = 1; x <= 13; x++) post(x, -11); rail(1, -11, 13, -11);
  for (let z = -11; z <= 1; z++) post(1, z); rail(1, -11, 1, 1);
  // árboles
  const trees = new Blocks('trees');
  function tree(x, z, h = 5) {
    for (let y = 0; y < h; y++) trees.set(x, y, z, 'log');
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = -2; dy <= 1; dy++) {
      const r = Math.abs(dx) + Math.abs(dz) + Math.max(0, dy);
      if ((dx || dz || dy > -1) && r <= 3 && !(Math.abs(dx) === 2 && Math.abs(dz) === 2)) if (!(dx === 0 && dz === 0 && dy < 0)) trees.set(x + dx, h + dy, z + dz, 'leaves');
    }
    trees.set(x, h + 2, z, 'leaves');
  }
  [[-22, 8], [17, -12], [19, 9], [-24, -9], [9, 22], [-6, 24], [24, -2], [-30, 18], [30, 20], [15, 30],
   [-18, 30], [26, -28], [-14, -26], [6, -28], [-34, -2], [36, 6], [52, -16], [56, 22], [-40, 26], [-70, 20], [-72, -12], [-36, -24], [-28, 40], [8, 44], [28, 40]]
    .forEach(([x, z], i) => tree(x, z, 4 + (i % 3)));
  scene.add(trees.build());
  // flores y pasto (evitando construcciones y caminos)
  for (let i = 0; i < 520; i++) {
    const x = Math.floor(-78 + rnd() * 138), z = Math.floor(-12 + rnd() * 62);
    if (z >= 13 && z <= 16) continue;
    if (x > -17 && x < 14 && z > -12 && z < 12) continue;
    if (x > 31 && x < 50 && z > -10 && z < 13) continue;
    if (x > -63 && x < -37 && z > -18 && z < 12) continue;
    const t = rnd(); plants.add(t < 0.7 ? 'tallgrass' : t < 0.85 ? 'poppy' : 'dandelion', x, z, 0, t < 0.7 ? 0.8 : 0.7);
  }
  for (let i = 0; i < 26; i++) { const x = -3 + Math.floor(rnd() * 9), z = 3 + Math.floor(rnd() * 10); if (Math.abs(x - 1) + Math.abs(z - 8) > 3) plants.add(rnd() < 0.5 ? 'poppy' : 'tallgrass', x, z, 0, 0.6); }
  plants.build(deco);

  // ---------------------------------------------------------- casa del bisabuelo
  function house(b, x0, z0, x1, z1, h, roofType = 'spruce') {
    if (!b.alt) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) b.set(x, -1, z, 'cobble');
    for (let y = 0; y < h; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      if (!(x === x0 || x === x1 || z === z0 || z === z1)) continue;
      const corner = (x === x0 || x === x1) && (z === z0 || z === z1);
      b.set(x, y, z, corner ? 'log' : 'planks');
    }
    let k = 0;
    for (let y = h; x0 - 1 + k <= x1 + 1 - k && z0 - 1 + k <= z1 + 1 - k; y++, k++)
      for (let x = x0 - 1 + k; x <= x1 + 1 - k; x++) for (let z = z0 - 1 + k; z <= z1 + 1 - k; z++)
        b.set(x, y, z, roofType);
  }
  const casa = new Blocks('casa');
  house(casa, -14, -6, -7, 1, 4);
  casa.del(-11, 0, 1); casa.del(-11, 1, 1);                                   // puerta
  for (const z of [-4, -1]) { casa.set(-14, 1, z, 'glass'); casa.set(-14, 2, z, 'glass'); casa.set(-7, 1, z, 'glass'); casa.set(-7, 2, z, 'glass'); }
  casa.set(-9, 1, 1, 'glass'); casa.set(-8, 1, 1, 'glass'); casa.set(-13, 1, 1, 'glass');
  for (let y = 4; y <= 8; y++) casa.set(-9, y, -4, 'cobble');                // chimenea
  scene.add(casa.build()); W.casa = casa;
  const door = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.15), new THREE.MeshLambertMaterial({ map: blockMats('door')[0].map }));
  door.position.set(-10.5, 1, 1.85); casa.group.add(door);
  // antorchas en postes frente a la casa
  W.torchSpots = [];
  for (const x of [-15, -5]) {
    post(x, 2.2, 1.6);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.18), new THREE.MeshBasicMaterial({ color: 0xffc040 }));
    fl.position.set(x + 0.5, 1.75, 2.7); deco.add(fl); W.torchSpots.push(fl.position.clone());
  }
  // casa nueva (final): más grande, de dos pisos
  const casa2 = new Blocks('casa2', true);
  house(casa2, -17, -9, -6, 1, 7, 'stonebrick');
  for (let y = 3; y <= 3; y++) for (let x = -17; x <= -6; x++) { casa2.set(x, y, 1, 'spruce'); casa2.set(x, y, -9, 'spruce'); }
  casa2.del(-11, 0, 1); casa2.del(-11, 1, 1); casa2.del(-12, 0, 1); casa2.del(-12, 1, 1);
  for (const x of [-15, -14, -9, -8]) for (const y of [1, 2, 5]) casa2.set(x, y, 1, 'glass');
  for (const z of [-7, -6, -3, -2]) for (const y of [1, 2, 5]) { casa2.set(-17, y, z, 'glass'); casa2.set(-6, y, z, 'glass'); }
  for (let x = -17; x <= -6; x++) casa2.set(x, 0, 2, 'hedge');
  casa2.del(-11, 0, 2); casa2.del(-12, 0, 2);
  scene.add(casa2.build()); casa2.group.visible = false; W.casa2 = casa2;
  for (const x of [-16, -14, -9, -7]) { const f = plant('poppy', x, 3, 0, 0.7); casa2.group.add(f); }

  // ---------------------------------------------------------- escuela
  const esc = new Blocks('escuela');
  for (let y = 0; y < 6; y++) for (let x = 33; x <= 48; x++) for (let z = -9; z <= -2; z++)
    if (x === 33 || x === 48 || z === -9 || z === -2) esc.set(x, y, z, y === 0 ? 'cobble' : 'stonebrick');
  esc.fill(32, 6, -10, 49, 6, -1, 'spruce'); esc.fill(34, 7, -8, 47, 7, -3, 'spruce');
  for (const x of [35, 36, 38, 39, 43, 44, 46, 47]) for (const y of [2, 3]) esc.set(x, y, -2, 'glass');
  esc.del(40, 0, -2); esc.del(41, 0, -2); esc.del(40, 1, -2); esc.del(41, 1, -2);
  for (let x = 34; x <= 47; x++) for (let z = -1; z <= 12; z++) if ((x + z) % 7 !== 0) esc.set(x, -1, z, 'gravel');
  scene.add(esc.build());
  const sc = canvas(256, 48); const sg = sc.getContext('2d'); sg.fillStyle = '#6b4a2b'; sg.fillRect(0, 0, 256, 48);
  sg.fillStyle = '#3d2a17'; sg.fillRect(0, 0, 256, 4); sg.fillRect(0, 44, 256, 4); sg.fillStyle = '#fff'; sg.font = 'bold 34px DejaVu Sans'; sg.textAlign = 'center'; sg.fillText('ESCUELA', 128, 37);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.85), new THREE.MeshLambertMaterial({ map: texFromCanvas(sc) }));
  sign.position.set(41, 4.6, -0.94); scene.add(sign);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 7, 0.15), new THREE.MeshLambertMaterial({ color: 0xcccccc })); pole.position.set(46.5, 3.5, 3); scene.add(pole);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 0.05), new THREE.MeshLambertMaterial({ color: 0x2a62c9 })); flag.position.set(47.3, 6.4, 3); scene.add(flag);

  // ---------------------------------------------------------- mansión de Don Federico
  const man = new Blocks('mansion');
  for (let y = 0; y < 9; y++) for (let x = -61; x <= -39; x++) for (let z = -17; z <= -5; z++) {
    if (!(x === -61 || x === -39 || z === -17 || z === -5)) continue;
    const corner = (x === -61 || x === -39) && (z === -17 || z === -5);
    man.set(x, y, z, corner || y === 0 || y === 4 || y === 8 ? 'gold' : 'quartz');
  }
  man.fill(-62, 9, -18, -38, 9, -4, 'quartz'); man.fill(-60, 10, -16, -40, 10, -6, 'gold'); man.fill(-58, 11, -14, -42, 11, -8, 'quartz');
  for (const x of [-59, -58, -56, -55, -45, -44, -42, -41]) for (const y of [1, 2, 3, 5, 6, 7]) man.set(x, y, -5, 'glass');
  for (const y of [5, 6, 7]) for (const x of [-52, -51, -50, -49, -48]) man.set(x, y, -5, 'glass');
  for (const x of [-51, -50, -49]) for (const y of [0, 1, 2]) man.set(x, y, -5, 'black');
  for (const x of [-57, -53, -47, -43]) for (let y = 0; y < 9; y++) man.set(x, y, -3, 'quartz');
  man.fill(-58, 8, -4, -42, 8, -3, 'quartz');
  for (let z = -2; z <= 12; z++) for (const x of [-51, -50, -49]) man.set(x, -1, z, 'carpet_red');
  for (let z = -2; z <= 12; z++) { man.set(-54, 0, z, 'hedge'); man.set(-46, 0, z, 'hedge'); }
  man.fill(-60, 0, 2, -57, 0, 5, 'stonebrick'); man.fill(-59, 0, 3, -58, 0, 4, 'water'); man.fill(-59, 1, 3, -58, 2, 4, null);
  man.set(-59, 1, 3, 'gold'); man.set(-59, 2, 3, 'gold');
  scene.add(man.build());

  // ---------------------------------------------------------- cuarto (interior)
  const cu = new Blocks('cuarto');
  cu.fill(-5, -1, 95, 5, -1, 105, 'planks'); cu.fill(-5, 4, 95, 5, 4, 105, 'spruce');
  for (let y = 0; y < 4; y++) for (let x = -5; x <= 5; x++) for (let z = 95; z <= 105; z++)
    if (x === -5 || x === 5 || z === 95 || z === 105) cu.set(x, y, z, ((x === -5 || x === 5) && (z === 95 || z === 105)) ? 'log' : 'planks');
  cu.set(-5, 1, 100, 'glass'); cu.set(-5, 2, 100, 'glass'); cu.set(-5, 1, 101, 'glass'); cu.set(-5, 2, 101, 'glass');
  cu.set(-4, 0, 96, 'furnace'); cu.set(-3, 0, 96, 'crafting'); cu.set(-2, 0, 96, 'bookshelf'); cu.set(-1, 0, 96, 'bookshelf'); cu.set(-1, 1, 96, 'bookshelf');
  cu.set(4, 0, 104, 'bookshelf'); cu.set(3, 0, 104, 'crafting');
  cu.del(2, -1, 98);
  scene.add(cu.build()); W.cuarto = cu;
  const chest1 = chestMesh(); chest1.position.set(-4.5 + 4, 0.44, 96.5); scene.add(chest1);
  // trampilla (bajo la cama) con luz que sale de abajo
  const trapPivot = new THREE.Group(); trapPivot.position.set(2, -0.06, 98); scene.add(trapPivot);
  const trap = new THREE.Mesh(new THREE.BoxGeometry(1, 0.12, 1), new THREE.MeshLambertMaterial({ map: blockMats('trapdoor')[0].map }));
  trap.position.set(0.5, 0, 0.5); trapPivot.add(trap); W.trap = trapPivot;
  const hole = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.02, 0.98), new THREE.MeshBasicMaterial({ color: 0xffb455 }));
  hole.position.set(2.5, -0.5, 98.5); scene.add(hole); W.trapGlow = hole;
  const glowLight = new THREE.PointLight(0xffa040, 0, 7, 1.5); glowLight.position.set(2.5, 0.2, 98.5); scene.add(glowLight); W.trapLight = glowLight;
  // cama (2 bloques) que se mueve
  const bed = new THREE.Group();
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1, 0.56, 2), [...blockMats('wool_red').slice(0, 2),
    new THREE.MeshLambertMaterial({ map: blockMats('bed_top')[0].map }), ...blockMats('planks').slice(3, 6)]);
  bedFrame.position.set(0.5, 0.28, 1); bed.add(bedFrame);
  bed.position.set(2, 0, 97); scene.add(bed); W.bed = bed;
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 1), blockMats('spruce')); tableTop.position.set(-3.5, 0.95, 102.5); scene.add(tableTop);
  const tleg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 0.2), blockMats('spruce')); tleg.position.set(-3.5, 0.45, 102.5); scene.add(tleg);
  W.torchCuarto = [new THREE.Vector3(0.5, 2.6, 96.2), new THREE.Vector3(-3.5, 1.3, 102.5)];
  for (const p of W.torchCuarto) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.16), new THREE.MeshBasicMaterial({ color: 0xffd060 })); f.position.copy(p); scene.add(f); }
  addPainting(scene, 'abuelo', new THREE.Vector3(2.5, 2.2, 96.03), 0, 1.6, 1.1);

  // ---------------------------------------------------------- sótano secreto
  const so = new Blocks('sotano');
  so.fill(34, -1, 95, 47, -1, 106, 'stonebrick'); so.fill(34, 4, 95, 47, 4, 106, 'cobble');
  for (let y = 0; y < 4; y++) for (let x = 34; x <= 47; x++) for (let z = 95; z <= 106; z++)
    if (x === 34 || x === 47 || z === 95 || z === 106) so.set(x, y, z, 'cobble');
  for (let x = 41; x <= 46; x++) { so.set(x, 0, 96, 'bookshelf'); so.set(x, 1, 96, 'bookshelf'); }
  so.set(35, 0, 96, 'crafting'); so.set(35, 0, 97, 'furnace');
  for (const z of [100, 101]) for (const y of [0, 1, 2]) so.set(46, y, z, 'iron');
  so.del(36, 4, 98);
  scene.add(so.build());
  for (const [x, z] of [[44, 105], [45, 105]]) { const c = chestMesh(); c.position.set(x + 0.5, 0.44, z + 0.5); c.rotation.y = Math.PI; scene.add(c); }
  const lad = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4, 0.08), new THREE.MeshLambertMaterial({ map: blockMats('planks')[0].map })); lad.position.set(36.5, 2, 98.1); scene.add(lad);
  addPainting(scene, 'mineros', new THREE.Vector3(38.5, 2.1, 96.03), 0, 2.6, 1.75);
  // cadenas y letrero en la puerta sellada
  for (const s of [-1, 1]) { const ch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 2.6), new THREE.MeshLambertMaterial({ color: 0x555555 })); ch.position.set(45.94, 1.5, 101); ch.rotation.x = s * 0.6; scene.add(ch); }
  const nc = canvas(128, 64); const ng = nc.getContext('2d'); ng.fillStyle = '#7a5532'; ng.fillRect(0, 0, 128, 64); ng.fillStyle = '#fff'; ng.font = 'bold 26px DejaVu Sans'; ng.textAlign = 'center'; ng.fillText('NO', 64, 28); ng.fillText('ABRIR', 64, 56);
  const ns = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshLambertMaterial({ map: texFromCanvas(nc) })); ns.position.set(45.93, 2.6, 101); ns.rotation.y = -Math.PI / 2; scene.add(ns);
  W.torchSotano = [new THREE.Vector3(37.5, 2.5, 96.3), new THREE.Vector3(46.6, 2.3, 103.5), new THREE.Vector3(35.4, 2.2, 104)];
  for (const p of W.torchSotano) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.16), new THREE.MeshBasicMaterial({ color: 0xffd060 })); f.position.copy(p); scene.add(f); }
  const dia = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshLambertMaterial({ color: 0x6ff0ff, emissive: 0x2aa0b0 })); dia.position.set(43.5, 2.5, 97.3); scene.add(dia);

  // ---------------------------------------------------------- mina de diamantes
  const mi = new Blocks('mina'); setSeed(99);
  for (let x = 68; x <= 112; x++) for (let z = 97; z <= 105; z++) for (let y = -1; y <= 5; y++) {
    const inside = z >= 99 && z <= 103 && y >= 0 && y <= 3 && x < 111;
    if (inside) continue;
    const edge = z === 98 || z === 104 || y === -1 || y === 4 || x === 111;
    if (!edge) continue;
    mi.set(x, y, z, rnd() < 0.16 ? 'diamond_ore' : (rnd() < 0.3 ? 'cobble' : 'stone'));
  }
  for (let x = 70; x <= 108; x += 6) { mi.set(x, 0, 99, 'log'); mi.set(x, 1, 99, 'log'); mi.set(x, 2, 99, 'log'); mi.set(x, 0, 103, 'log'); mi.set(x, 1, 103, 'log'); mi.set(x, 2, 103, 'log'); for (let z = 99; z <= 103; z++) mi.set(x, 3, z, 'planks'); }
  mi.fill(68, 0, 99, 68, 3, 103, 'stone');
  scene.add(mi.build());
  const railMat = new THREE.MeshLambertMaterial({ color: 0x6b6b6b });
  for (const dz of [-0.3, 0.3]) { const r = new THREE.Mesh(new THREE.BoxGeometry(40, 0.06, 0.08), railMat); r.position.set(89, 0.05, 101.5 + dz); scene.add(r); }
  for (let x = 70; x < 109; x += 1) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.9), new THREE.MeshLambertMaterial({ color: 0x6d4c2a })); t.position.set(x + 0.5, 0.03, 101.5); scene.add(t); }
  W.torchMina = [new THREE.Vector3(76, 2.3, 99.3), new THREE.Vector3(88, 2.3, 103.7), new THREE.Vector3(100, 2.3, 99.3)];
  W.torchMinaMeshes = W.torchMina.map(p => { const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.16), new THREE.MeshBasicMaterial({ color: 0xffd060 })); f.position.copy(p); scene.add(f); return f; });
  // la criatura del final (ojos rojos)
  const eyes = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.2), new THREE.MeshLambertMaterial({ color: 0x120a0a })); body.position.y = 0.9; eyes.add(body);
  W.eyeMeshes = [];
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.05), new THREE.MeshBasicMaterial({ color: k ? 0xff6a50 : 0xff1a10, fog: false }));
    e.scale.set(1, 1, 1); e.position.set(s * (0.3 + k * 0.42), 1.1 + k * 0.16, 0.62); eyes.add(e); W.eyeMeshes.push(e);
  }
  eyes.position.set(108.5, 0, 101.5); eyes.rotation.y = -Math.PI / 2; scene.add(eyes); W.eyes = eyes;

  // ---------------------------------------------------------- TNT, humo y partículas
  const tnt = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), blockMats('tnt')); tnt.visible = false; scene.add(tnt); W.tnt = tnt;
  const flash = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.02, 1.02), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })); tnt.add(flash); W.tntFlash = flash;
  W.particles = [];
  const pmats = [0xf6f0e0, 0xbdbdbd, 0x8a8a8a, 0x5a5a5a, 0xffb43c, 0xff7a1a].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true }));
  for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), pmats[i % pmats.length]); m.visible = false; scene.add(m); W.particles.push(m); }
  W.dirt = [];
  const dm = new THREE.MeshLambertMaterial({ color: 0x6e4a2e });
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), dm); m.visible = false; scene.add(m); W.dirt.push(m); }

  // ---------------------------------------------------------- cielo: nubes, sol, luna, estrellas
  const clouds = new THREE.Group(); setSeed(5);
  const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 40; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(8 + rnd() * 14, 1.6, 5 + rnd() * 8), cm); c.position.set(-140 + rnd() * 280, 44, -120 + rnd() * 240); clouds.add(c); }
  scene.add(clouds); W.clouds = clouds;
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: 0xfff4b0, fog: false })); scene.add(sun); W.sun = sun;
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ color: 0xe8eef8, fog: false })); scene.add(moon); W.moon = moon;
  const sp = []; setSeed(77);
  for (let i = 0; i < 900; i++) { const th = rnd() * Math.PI * 2, ph = rnd() * 1.2 + 0.15; sp.push(Math.cos(th) * Math.cos(ph) * 200, Math.sin(ph) * 200, Math.sin(th) * Math.cos(ph) * 200); }
  const sg2 = new THREE.BufferGeometry(); sg2.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg2, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })); scene.add(stars); W.stars = stars;
  Blocks.buildAll();
  W.outdoor = [ground.group, deco, trees.group, casa.group, casa2.group, clouds];
  return W;
}

function chestMesh() {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.88), blockMats('chest')); return m;
}

function addPainting(scene, kind, pos, rotY, w, h) {
  const c = canvas(48, 32); const g = c.getContext('2d');
  if (kind === 'mineros') {
    // dos mineros jóvenes con picos, frente a una pared de diamantes (en sepia)
    g.fillStyle = '#5a4630'; g.fillRect(0, 0, 48, 32); g.fillStyle = '#7d6648'; g.fillRect(2, 2, 44, 28);
    g.fillStyle = '#4d3a26'; for (let i = 0; i < 9; i++) g.fillRect(3 + (i * 5) % 41, 3 + (i * 7) % 10, 3, 2);
    g.fillStyle = '#c8f2ee'; for (let i = 0; i < 7; i++) g.fillRect(5 + i * 6, 5 + (i % 3) * 3, 2, 2);
    const fig = (x, shirt) => {
      g.fillStyle = '#e0c098'; g.fillRect(x, 10, 6, 6); g.fillStyle = '#2b2018'; g.fillRect(x, 10, 6, 2); g.fillRect(x + 1, 13, 1, 1); g.fillRect(x + 4, 13, 1, 1);
      g.fillStyle = shirt; g.fillRect(x, 16, 6, 7); g.fillRect(x - 2, 16, 2, 6); g.fillRect(x + 6, 16, 2, 6);
      g.fillStyle = '#3a2c20'; g.fillRect(x, 23, 6, 6);
    };
    fig(13, '#8a9aa0'); fig(28, '#3a3436');
    g.fillStyle = '#6b4a2b'; g.fillRect(8, 12, 1, 9); g.fillStyle = '#9aa'; g.fillRect(6, 11, 5, 1);
    g.fillStyle = '#6b4a2b'; g.fillRect(38, 12, 1, 9); g.fillStyle = '#9aa'; g.fillRect(36, 11, 5, 1);
    g.fillStyle = '#e8c040'; g.fillRect(22, 18, 2, 2);
    g.fillStyle = '#8a6a3a'; g.fillRect(0, 0, 48, 2); g.fillRect(0, 30, 48, 2); g.fillRect(0, 0, 2, 32); g.fillRect(46, 0, 2, 32);
  } else {
    g.fillStyle = '#3c6e9a'; g.fillRect(0, 0, 48, 32); g.fillStyle = '#5ea04a'; g.fillRect(0, 20, 48, 12);
    g.fillStyle = '#f0d040'; g.fillRect(34, 4, 6, 6); g.fillStyle = '#6b4a2b'; g.fillRect(8, 12, 12, 9); g.fillStyle = '#8a3a2a'; g.fillRect(6, 9, 16, 4);
    g.fillStyle = '#8a6a3a'; g.fillRect(0, 0, 48, 2); g.fillRect(0, 30, 48, 2); g.fillRect(0, 0, 2, 32); g.fillRect(46, 0, 2, 32);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: texFromCanvas(c) }));
  m.position.copy(pos); m.rotation.y = rotY; scene.add(m);
}
