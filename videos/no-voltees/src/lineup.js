// Vitrina de personajes (fondo gris, como los renders de referencia). ?n=melisa o lista separada por comas
import * as THREE from 'three';
import { makeTextures, loadSkins } from './engine.js';
import { char } from './world.js';
const q = new URLSearchParams(location.search);
const names = (q.get('n') || 'melisa').split(',');
const W = +(q.get('w') || 1024), H = +(q.get('h') || 1024);
const ACC = { melisa: { longHair: '#16121a' }, rana: { frogEyes: true }, gatita: { catEars: '#f2a7c0' }, alcalde: { fedora: true }, diablito: { horns: true, tail: '#a3192a' },
  tele: { antennas: true }, azul: { catEars: '#7c9be0' }, amarillo: { cap: '#e8b830' }, bruja: { witch: true }, bisabuelo: { fedora: true } };
window.ready = (async () => {
  makeTextures();
  await loadSkins(['melisa', 'primo', 'rana', 'gatita', 'alcalde', 'bisabuelo', 'diablito', 'tele', 'azul', 'amarillo', 'bruja', 'rubio', 'gris', 'rosa', 'nube']);
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.outputColorSpace = THREE.SRGBColorSpace;
  document.body.appendChild(r.domElement);
  const s = new THREE.Scene(); s.background = new THREE.Color(0xb4b4bc);
  s.add(new THREE.HemisphereLight(0xffffff, 0x8a8a90, 1.6));
  const l = new THREE.DirectionalLight(0xffffff, 1.4); l.position.set(3, 6, 8); s.add(l);
  const cols = Math.min(names.length, +(q.get('cols') || 5)), rows = Math.ceil(names.length / cols);
  names.forEach((n, i) => {
    const c = char(n, ACC[n] || {}); const x = (i % cols - (cols - 1) / 2) * 1.6, y = -Math.floor(i / cols) * 2.9;
    c.root.position.set(x, y, 0); c.root.rotation.y = +(q.get('ry') || 0.35) + (q.get('back') && i % 2 ? Math.PI : 0); s.add(c.root); c.pose({});
  });
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
  const cy = 1.05 - (rows - 1) * 1.45, dist = Math.max(cols * 1.6 / (W / H), rows * 2.9) / (2 * Math.tan(15 * Math.PI / 180)) * 1.08;
  const zm = +(q.get('z') || 1), ly = q.get('ly') ? +q.get('ly') : cy; cam.position.set(0, ly + 0.2, dist / zm); cam.lookAt(0, ly, 0);
  r.render(s, cam);
  window.shot = r.domElement.toDataURL('image/png');
  return true;
})();
