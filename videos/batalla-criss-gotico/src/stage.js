// Escenario oscuro de concierto: suelo brillante, pared con neones, cartel "CRISS GÓTICO",
// estructura de focos, luces ambiente y focos con cono volumétrico.
import * as THREE from 'three';
import { makeCanvas, canvasTex, makeLightCone, makeFloorPool } from './props.js';
import { mulberry32, clamp } from './util.js';

// Entorno suave para reflejos dorados
let _envGold = null;
export function envGold(renderer) {
  if (_envGold) return _envGold;
  const s = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; void main(){ vec3 d = normalize(vP);
      vec3 top = vec3(0.75,0.7,0.8), hor = vec3(0.35,0.28,0.42), bot = vec3(0.03,0.03,0.05);
      vec3 c = d.y > 0.0 ? mix(hor, top, pow(d.y,0.7)) : mix(hor, bot, pow(-d.y,0.35));
      float spot = pow(max(dot(d, normalize(vec3(0.3,0.85,0.4))),0.0), 30.0)*2.2;
      float spot2 = pow(max(dot(d, normalize(vec3(-0.7,0.35,-0.45))),0.0), 10.0)*0.8;
      float band = smoothstep(0.08, 0.0, abs(d.y-0.12))*0.25;
      gl_FragColor = vec4(c + vec3(1.0,0.95,0.85)*spot + vec3(0.7,0.5,1.0)*spot2 + vec3(0.9,0.7,1.0)*band, 1.0); }`,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), mat));
  const pm = new THREE.PMREMGenerator(renderer);
  _envGold = pm.fromScene(s, 0.02).texture;
  return _envGold;
}

function floorTexture() {
  const c = makeCanvas(256, 256), x = c.getContext('2d');
  const rng = mulberry32(12);
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
    const v = 14 + Math.floor(rng() * 8);
    x.fillStyle = `rgb(${v},${v - 2},${v + 6})`; x.fillRect(i * 16, j * 16, 16, 16);
    x.fillStyle = 'rgba(255,255,255,0.025)'; x.fillRect(i * 16, j * 16, 16, 1); x.fillRect(i * 16, j * 16, 1, 16);
  }
  const t = canvasTex(c, { nearest: true });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 40);
  return t;
}

// Cartel gótico "Criss Gótico" con corona
export function bannerCanvas() {
  const W = 2048, H = 1152;
  const c = makeCanvas(W, H), x = c.getContext('2d');
  const g = x.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.62);
  g.addColorStop(0, '#3a1260'); g.addColorStop(0.55, '#1a0830'); g.addColorStop(1, '#07030d');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // marco ornamental
  x.strokeStyle = '#e8b64a'; x.lineWidth = 26; x.strokeRect(40, 40, W - 80, H - 80);
  x.lineWidth = 8; x.strokeRect(90, 90, W - 180, H - 180);
  for (const [cx, cy] of [[90, 90], [W - 90, 90], [90, H - 90], [W - 90, H - 90]]) { x.fillStyle = '#e8b64a'; x.beginPath(); x.arc(cx, cy, 34, 0, 7); x.fill(); x.fillStyle = '#7a2cc8'; x.beginPath(); x.arc(cx, cy, 16, 0, 7); x.fill(); }
  // corona
  x.save(); x.translate(W / 2, 250); x.fillStyle = '#f0bd45'; x.strokeStyle = '#7a4a10'; x.lineWidth = 8;
  x.beginPath(); x.moveTo(-170, 80); x.lineTo(-190, -70); x.lineTo(-95, 10); x.lineTo(0, -110); x.lineTo(95, 10); x.lineTo(190, -70); x.lineTo(170, 80); x.closePath(); x.fill(); x.stroke();
  x.fillRect(-175, 70, 350, 40); x.strokeRect(-175, 70, 350, 40);
  for (const [px, py, col] of [[0, -110, '#ff3355'], [-190, -70, '#3aa0ff'], [190, -70, '#3aa0ff'], [0, 90, '#b050ff']]) { x.fillStyle = col; x.beginPath(); x.arc(px, py, 20, 0, 7); x.fill(); }
  x.restore();
  // texto gótico
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '330px Gotica';
  x.shadowColor = 'rgba(190,120,255,0.9)'; x.shadowBlur = 40;
  x.lineWidth = 18; x.strokeStyle = '#2a0a40'; x.strokeText('Criss Gótico', W / 2, 650);
  const tg = x.createLinearGradient(0, 500, 0, 800);
  tg.addColorStop(0, '#fff1c0'); tg.addColorStop(0.5, '#f0b93a'); tg.addColorStop(1, '#b8741a');
  x.fillStyle = tg; x.fillText('Criss Gótico', W / 2, 650);
  x.shadowBlur = 0;
  x.font = '64px Bangers'; x.fillStyle = '#c9a0ff'; x.fillText('★  EL ORIGINAL  ★', W / 2, 930);
  return c;
}

export class StageSpot {
  constructor(scene, { color = 0xfff0dc, angle = 0.19, height = 130, intensity = 9, shadow = false, coneInt = 0.22, pool = 0.35, x = 0, z = 0, front = 6 } = {}) {
    this.front = front;
    this.light = new THREE.SpotLight(color, 0, 0, angle, 0.45, 0);
    this.light.position.set(x, height, z + 6);
    this.light.target.position.set(x, 0, z);
    if (shadow) {
      this.light.castShadow = true;
      this.light.shadow.mapSize.set(1024, 1024);
      this.light.shadow.bias = -0.0004; this.light.shadow.normalBias = 0.35;
      this.light.shadow.camera.near = 40; this.light.shadow.camera.far = 220;
    }
    scene.add(this.light); scene.add(this.light.target);
    this.height = height; this.angle = angle; this.maxI = intensity; this.coneMax = coneInt; this.poolMax = pool;
    this.cone = makeLightCone({ height: 1, radius: 1, color });
    scene.add(this.cone);
    this.pool = makeFloorPool(1, color);
    scene.add(this.pool);
    // foco físico en la estructura
    const lamp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 7, 12), new THREE.MeshStandardMaterial({ color: 0x1a1a20, roughness: 0.5, metalness: 0.6 }));
    lamp.add(body);
    this.lens = new THREE.Mesh(new THREE.CircleGeometry(3.6, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(color), toneMapped: false }));
    this.lens.rotation.x = Math.PI / 2; this.lens.position.y = -3.55; lamp.add(this.lens);
    scene.add(lamp); this.lamp = lamp;
    this._v = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._up = new THREE.Vector3(0, 1, 0);
    this.level = 0;
    this.setAim(x, z);
  }
  setAim(x, z, fromX = null, fromZ = null) {
    const L = this.light;
    L.position.set(fromX ?? x, this.height, (fromZ ?? z) + this.front);
    L.target.position.set(x, 0, z);
    L.target.updateMatrixWorld();
    // cono visible: casi vertical (la luz real viene algo más de frente para iluminar caras)
    const P = this._p || (this._p = new THREE.Vector3()), T = L.target.position;
    P.set(fromX ?? x, this.height, (fromZ ?? z) + 6);
    const dir = this._v.copy(P).sub(T);
    const len = dir.length();
    dir.normalize();
    const r = Math.tan(this.angle) * len;
    this.cone.scale.set(r, len, r);
    this.cone.position.copy(T).add(P).multiplyScalar(0.5);
    this.cone.quaternion.setFromUnitVectors(this._up, dir);
    this.cone.material.uniforms.uH.value = 1;
    this.pool.position.set(T.x, 0.06, T.z);
    this.pool.scale.set(r * 1.25, r * 1.25, 1);
    this.lamp.position.copy(P).addScaledVector(dir, 2);
    this.lamp.quaternion.copy(this.cone.quaternion);
  }
  set(level, t = 0) {
    this.level = level;
    this.light.intensity = this.maxI * level;
    this.cone.material.uniforms.uInt.value = this.coneMax * level;
    this.cone.material.uniforms.uTime.value = t;
    this.cone.visible = level > 0.003;
    this.pool.material.opacity = this.poolMax * level;
    this.pool.visible = level > 0.003;
    this.lens.material.color.copy(this.light.color).multiplyScalar(0.25 + 3.5 * level);
  }
}

// Encendido con parpadeo (clunk) y apagado
export function flickOn(t, t0, dur = 0.16) {
  if (t < t0) return 0;
  const d = t - t0;
  if (d > dur) return 1;
  const p = d / dur;
  if (p < 0.25) return 1;
  if (p < 0.45) return 0.15;
  if (p < 0.6) return 0.9;
  if (p < 0.72) return 0.35;
  return 1;
}
export function onOff(t, on, off, fadeOff = 0.12) {
  if (t < on) return 0;
  const a = flickOn(t, on);
  if (off != null && t > off) return a * clamp(1 - (t - off) / fadeOff);
  return a;
}

export function buildStage(scene, renderer) {
  const S = {};
  scene.background = new THREE.Color(0x040307);
  scene.fog = new THREE.FogExp2(0x05040a, 0.0042);
  // suelo
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTexture(), color: 0xffffff, roughness: 0.34, metalness: 0.15 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(700, 2, 700), floorMat);
  floor.position.y = -1; floor.receiveShadow = true; scene.add(floor);
  // borde del escenario con luces
  const edge = new THREE.Mesh(new THREE.BoxGeometry(260, 1.2, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.25, 1.4), toneMapped: false }));
  edge.position.set(0, 0.6, 60); scene.add(edge);
  // pared del fondo
  const wall = new THREE.Mesh(new THREE.BoxGeometry(700, 260, 4), new THREE.MeshStandardMaterial({ color: 0x0b0912, roughness: 0.9 }));
  wall.position.set(0, 130, -98); wall.receiveShadow = true; scene.add(wall);
  // neones verticales
  S.neons = [];
  const rng = mulberry32(4);
  for (let i = -6; i <= 6; i++) {
    if (Math.abs(i) <= 1) continue;
    const col = i % 2 ? new THREE.Color(0.8, 0.3, 2.2) : new THREE.Color(2.0, 0.35, 1.2);
    const m = new THREE.MeshBasicMaterial({ color: col.clone(), toneMapped: false });
    const n = new THREE.Mesh(new THREE.BoxGeometry(1.4, 70 + rng() * 60, 1.4), m);
    n.position.set(i * 22, 70 + rng() * 20, -95); scene.add(n);
    S.neons.push({ m, base: col });
  }
  // cartel gótico
  const bc = bannerCanvas();
  S.bannerMat = new THREE.MeshBasicMaterial({ map: canvasTex(bc), toneMapped: false, color: new THREE.Color(0.45, 0.45, 0.45) });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(100, 56.25), S.bannerMat);
  banner.position.set(0, 74, -95.5); scene.add(banner);
  S.banner = banner;
  // marco dorado del cartel
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0ad3a, metalness: 0.95, roughness: 0.3, envMap: envGold(renderer), envMapIntensity: 1.2 });
  for (const [w, h, x, y] of [[106, 3, 0, 74 + 29.6], [106, 3, 0, 74 - 29.6], [3, 62, 53, 74], [3, 62, -53, 74]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 2.4), gold); b.position.set(x, y, -94.5); scene.add(b);
  }
  // estructura de focos (truss)
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x2a2a32, roughness: 0.45, metalness: 0.8 });
  for (const z of [-30, 26]) {
    for (const dy of [0, 4]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(300, 0.9, 0.9), trussMat); bar.position.set(0, 136 + dy, z); scene.add(bar);
      const bar2 = new THREE.Mesh(new THREE.BoxGeometry(300, 0.9, 0.9), trussMat); bar2.position.set(0, 136 + dy, z + 4); scene.add(bar2);
    }
  }
  // luces ambiente: muy tenues + contraluz morado para siluetas
  S.hemi = new THREE.HemisphereLight(0x4a4466, 0x08060c, 0.55); scene.add(S.hemi);
  S.rim = new THREE.DirectionalLight(0x8a64ff, 1.25); S.rim.position.set(-30, 90, -140); scene.add(S.rim);
  S.rim2 = new THREE.DirectionalLight(0xff4fb0, 0.55); S.rim2.position.set(80, 60, -120); scene.add(S.rim2);
  S.fill = new THREE.DirectionalLight(0x9fb4ff, 0.22); S.fill.position.set(10, 40, 120); scene.add(S.fill);
  return S;
}
