// Mundo de bloques (mesher con oclusión ambiental), objetos extruidos, cielo, sol y bola de fuego.
import * as THREE from 'three';
import { BLOCKS } from './textures.js';

// ---------------- Voxel mesher ----------------
const FACES = [
  { n: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], t: [1, 2], kind: 'side' },
  { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], t: [1, 2], kind: 'side' },
  { n: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], t: [0, 2], kind: 'top' },
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], t: [0, 2], kind: 'bottom' },
  { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], t: [0, 1], kind: 'side' },
  { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], t: [0, 1], kind: 'side' },
];
const AO_CURVE = [0.42, 0.6, 0.8, 1.0];

export class VoxelWorld {
  constructor(atlas) { this.atlas = atlas; this.map = new Map(); }
  k(x, y, z) { return ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512); }
  set(x, y, z, type) { if (type) this.map.set(this.k(x, y, z), { x, y, z, type }); else this.map.delete(this.k(x, y, z)); }
  get(x, y, z) { const b = this.map.get(this.k(x, y, z)); return b ? b.type : null; }
  fill(x0, y0, z0, x1, y1, z1, type) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) this.set(x, y, z, typeof type === 'function' ? type(x, y, z) : type);
  }
  solid(x, y, z) { return this.map.has(this.k(x, y, z)); }
  build({ scale = 16, offset = [0, 0, 0], castShadow = true, receiveShadow = true, roughness = 0.9, emissiveIntensity = 2.5 } = {}) {
    const A = this.atlas;
    const W = A.cols * A.tile, H = A.rows * A.tile;
    const eps = 0.02;
    const groups = [{ pos: [], nrm: [], uv: [], col: [], idx: [] }, { pos: [], nrm: [], uv: [], col: [], idx: [] }];
    for (const b of this.map.values()) {
      const def = BLOCKS[b.type];
      if (!def) continue;
      for (const f of FACES) {
        const nx = b.x + f.n[0], ny = b.y + f.n[1], nz = b.z + f.n[2];
        if (this.solid(nx, ny, nz)) continue;
        const tileIdx = f.kind === 'top' ? (def.top ?? def.all) : f.kind === 'bottom' ? (def.bottom ?? def.all) : (def.side ?? def.all);
        const tc = tileIdx % A.cols, tr = Math.floor(tileIdx / A.cols);
        const u0 = (tc * A.tile + eps) / W, u1 = ((tc + 1) * A.tile - eps) / W;
        const vT = 1 - (tr * A.tile + eps) / H, vB = 1 - ((tr + 1) * A.tile - eps) / H;
        const uvs = [[u0, vB], [u1, vB], [u1, vT], [u0, vT]];
        const g = groups[def.emissive ? 1 : 0];
        const base = g.pos.length / 3;
        const ao = [];
        for (let i = 0; i < 4; i++) {
          const c = f.v[i];
          g.pos.push((b.x + c[0]) * scale + offset[0], (b.y + c[1]) * scale + offset[1], (b.z + c[2]) * scale + offset[2]);
          g.nrm.push(...f.n);
          g.uv.push(...uvs[i]);
          // oclusión ambiental por vértice
          const d1 = [0, 0, 0], d2 = [0, 0, 0];
          d1[f.t[0]] = c[f.t[0]] ? 1 : -1;
          d2[f.t[1]] = c[f.t[1]] ? 1 : -1;
          const s1 = this.solid(nx + d1[0], ny + d1[1], nz + d1[2]) ? 1 : 0;
          const s2 = this.solid(nx + d2[0], ny + d2[1], nz + d2[2]) ? 1 : 0;
          const cc = this.solid(nx + d1[0] + d2[0], ny + d1[1] + d2[1], nz + d1[2] + d2[2]) ? 1 : 0;
          const a = s1 && s2 ? 0 : 3 - (s1 + s2 + cc);
          ao.push(a);
          const br = def.emissive ? 1 : AO_CURVE[a];
          g.col.push(br, br, br);
        }
        if (ao[0] + ao[2] >= ao[1] + ao[3]) g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else g.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      }
    }
    const geo = new THREE.BufferGeometry();
    const all = { pos: [], nrm: [], uv: [], col: [], idx: [] };
    let vOff = 0;
    const groupRanges = [];
    for (const g of groups) {
      const iStart = all.idx.length;
      for (const v of g.pos) all.pos.push(v); for (const v of g.nrm) all.nrm.push(v); for (const v of g.uv) all.uv.push(v); for (const v of g.col) all.col.push(v);
      for (const i of g.idx) all.idx.push(i + vOff);
      vOff += g.pos.length / 3;
      groupRanges.push([iStart, g.idx.length]);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(all.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(all.nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(all.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(all.col, 3));
    geo.setIndex(all.idx);
    geo.addGroup(groupRanges[0][0], groupRanges[0][1], 0);
    geo.addGroup(groupRanges[1][0], groupRanges[1][1], 1);
    geo.computeBoundingSphere();
    const mat = new THREE.MeshStandardMaterial({ map: A.texture, vertexColors: true, roughness, metalness: 0 });
    const emat = new THREE.MeshBasicMaterial({ map: A.texture, toneMapped: false, color: new THREE.Color(emissiveIntensity, emissiveIntensity * 0.9, emissiveIntensity * 0.75) });
    const mesh = new THREE.Mesh(geo, [mat, emat]);
    mesh.castShadow = castShadow; mesh.receiveShadow = receiveShadow;
    return mesh;
  }
}

// ---------------- Objetos extruidos desde un sprite (estilo ítem de Minecraft) ----------------
export function extrudeSprite(img, { voxel = 1, depth = 1, metalFn = null, emissiveFn = null } = {}) {
  const S = img.w, Hh = img.h;
  const tex = new THREE.CanvasTexture(img.toCanvas());
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  // mapas de metal/rugosidad/emisión
  const mk = (fn) => {
    const c = document.createElement('canvas'); c.width = S; c.height = Hh; const ctx = c.getContext('2d');
    const id = ctx.createImageData(S, Hh);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < S; x++) { const p = img.get(x, y); const v = p[3] ? fn(p) : [0, 0, 0]; const i = (y * S + x) * 4; id.data[i] = v[0]; id.data[i + 1] = v[1]; id.data[i + 2] = v[2]; id.data[i + 3] = 255; }
    ctx.putImageData(id, 0, 0);
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t;
  };
  const solid = (x, y) => x >= 0 && y >= 0 && x < S && y < Hh && img.get(x, y)[3] > 0;
  const pos = [], nrm = [], uv = [], idx = [];
  const quad = (p0, p1, p2, p3, n, u, v) => {
    const b = pos.length / 3;
    pos.push(...p0, ...p1, ...p2, ...p3);
    for (let i = 0; i < 4; i++) { nrm.push(...n); uv.push(u, v); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const d = depth * voxel / 2;
  for (let y = 0; y < Hh; y++) for (let x = 0; x < S; x++) {
    if (!solid(x, y)) continue;
    const u = (x + 0.5) / S, v = 1 - (y + 0.5) / Hh;
    const X0 = (x - S / 2) * voxel, X1 = X0 + voxel;
    const Y1 = (Hh / 2 - y) * voxel, Y0 = Y1 - voxel;
    quad([X0, Y0, d], [X1, Y0, d], [X1, Y1, d], [X0, Y1, d], [0, 0, 1], u, v);
    quad([X1, Y0, -d], [X0, Y0, -d], [X0, Y1, -d], [X1, Y1, -d], [0, 0, -1], u, v);
    if (!solid(x + 1, y)) quad([X1, Y0, d], [X1, Y0, -d], [X1, Y1, -d], [X1, Y1, d], [1, 0, 0], u, v);
    if (!solid(x - 1, y)) quad([X0, Y0, -d], [X0, Y0, d], [X0, Y1, d], [X0, Y1, -d], [-1, 0, 0], u, v);
    if (!solid(x, y - 1)) quad([X0, Y1, d], [X1, Y1, d], [X1, Y1, -d], [X0, Y1, -d], [0, 1, 0], u, v);
    if (!solid(x, y + 1)) quad([X0, Y0, -d], [X1, Y0, -d], [X1, Y0, d], [X0, Y0, d], [0, -1, 0], u, v);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 1 });
  if (metalFn) {
    mat.metalnessMap = mk(p => { const m = metalFn(p); return [0, Math.round(m.r * 255), Math.round(m.m * 255)]; });
    mat.roughnessMap = mat.metalnessMap; // G = rugosidad, B = metal
  }
  if (emissiveFn) { mat.emissiveMap = mk(emissiveFn); mat.emissive = new THREE.Color(1, 1, 1); mat.emissiveIntensity = 1; }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// ---------------- Cielo con nubes procedurales ----------------
const NOISE_GLSL = /* glsl */`
  float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float vnoise2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash21(i), hash21(i+vec2(1,0)), u.x), mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), u.x), u.y); }
  float fbm2(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<6;i++){ s+=a*vnoise2(p); p=p*2.03+vec2(17.1,9.2); a*=0.5; } return s; }
  float hash31(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float vnoise3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(hash31(i+vec3(0,0,0)),hash31(i+vec3(1,0,0)),f.x), mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x), mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y), f.z); }
  float fbm3(vec3 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*vnoise3(p); p=p*2.02+vec3(3.1,7.7,1.3); a*=0.5;} return s; }
`;
export { NOISE_GLSL };

export function makeSky(opts = {}) {
  const uniforms = {
    uTop: { value: new THREE.Color(opts.top || '#2f6fd6') },
    uHorizon: { value: new THREE.Color(opts.horizon || '#a9d4f5') },
    uBottom: { value: new THREE.Color(opts.bottom || '#6d8fae') },
    uSunDir: { value: new THREE.Vector3(...(opts.sunDir || [0.3, 0.5, -0.8])).normalize() },
    uSunColor: { value: new THREE.Color(opts.sunColor || '#fff4d6') },
    uSunPower: { value: opts.sunPower ?? 1 },
    uTime: { value: 0 },
    uCover: { value: opts.cover ?? 0.52 },
    uCloudScale: { value: opts.cloudScale ?? 1.6 },
    uCloudColor: { value: new THREE.Color(opts.cloudColor || '#ffffff') },
    uCloudShadow: { value: new THREE.Color(opts.cloudShadow || '#9db3cf') },
    uWind: { value: new THREE.Vector2(...(opts.wind || [0.01, 0.004])) },
    uGlow: { value: opts.glow ?? 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w*0.99999; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop, uHorizon, uBottom, uSunDir, uSunColor, uCloudColor, uCloudShadow; uniform float uTime, uCover, uCloudScale, uSunPower, uGlow; uniform vec2 uWind;
      varying vec3 vDir;
      ${NOISE_GLSL}
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uTop, pow(clamp(h,0.0,1.0), 0.5));
        col = mix(col, uBottom, smoothstep(0.0, -0.35, h));
        float sd = max(dot(d, uSunDir), 0.0);
        vec3 sun = uSunColor * (smoothstep(0.9994, 0.9997, sd) * 9.0 + pow(sd, 160.0) * 1.4 + pow(sd, 14.0) * 0.22 + pow(sd, 3.0) * 0.06) * uSunPower;
        if (h > -0.05) {
          float hh = max(h, 0.02);
          vec2 p = d.xz / (hh + 0.18) * uCloudScale + uWind * uTime * 60.0;
          vec2 q = vec2(fbm2(p*0.6), fbm2(p*0.6 + vec2(5.2,1.3)));
          float n = fbm2(p + q*1.4);
          float cov = smoothstep(uCover, uCover + 0.18, n);
          float lightN = fbm2(p + q*1.4 + uSunDir.xz * 0.25);
          float lit = clamp((n - lightN) * 5.0 + 0.55, 0.0, 1.0);
          vec3 cc = mix(uCloudShadow, uCloudColor, lit);
          cc += uSunColor * pow(sd, 6.0) * 0.5 * uGlow;
          float edge = smoothstep(uCover + 0.18, uCover, n) * cov; // borde brillante
          cc += uSunColor * edge * pow(sd, 3.0) * 0.6 * uGlow;
          float fade = smoothstep(-0.02, 0.12, h);
          col = mix(col, cc, cov * fade * 0.97);
          sun *= (1.0 - cov * fade * 0.85);
        }
        col += sun;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  mesh.userData.update = (t, camera) => { uniforms.uTime.value = t; mesh.position.copy(camera.position); };
  return mesh;
}

// ---------------- Bola de fuego / mini-sol ----------------
export function makeFireball(radius = 20) {
  const uniforms = { uTime: { value: 0 }, uIntensity: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, toneMapped: false,
    vertexShader: /* glsl */`varying vec3 vN; varying vec3 vP; varying vec3 vV;
      void main(){ vN = normalize(normalMatrix*normal); vP = position; vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`uniform float uTime, uIntensity; varying vec3 vN; varying vec3 vP; varying vec3 vV;
      ${NOISE_GLSL}
      void main(){
        vec3 p = normalize(vP) * 2.2;
        float n = fbm3(p + vec3(0.0, -uTime*1.2, uTime*0.4));
        float n2 = fbm3(p*2.3 + vec3(uTime*0.7, 0.0, -uTime*0.9));
        float f = n*0.65 + n2*0.35;
        float rim = 1.0 - max(dot(vN, vV), 0.0);
        vec3 c1 = vec3(1.0, 0.98, 0.85), c2 = vec3(1.0, 0.72, 0.18), c3 = vec3(0.95, 0.3, 0.05);
        vec3 col = mix(c1, c2, smoothstep(0.35, 0.6, f));
        col = mix(col, c3, smoothstep(0.55, 0.8, f) * 0.8 + rim*0.4);
        float hot = 3.2 - rim*1.2;
        gl_FragColor = vec4(col * hot * uIntensity, 1.0);
      }`,
  });
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), mat);
  g.add(core);
  // corona (sprite aditivo)
  const cc = document.createElement('canvas'); cc.width = cc.height = 256; const ctx = cc.getContext('2d');
  const gr = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.3, 'rgba(255,190,80,0.75)'); gr.addColorStop(0.55, 'rgba(255,120,30,0.25)'); gr.addColorStop(1, 'rgba(255,80,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 256, 256);
  const ct = new THREE.CanvasTexture(cc); ct.colorSpace = THREE.SRGBColorSpace;
  const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, color: new THREE.Color(2.2, 1.8, 1.2) }));
  corona.scale.set(radius * 5.2, radius * 5.2, 1);
  g.add(corona);
  const light = new THREE.PointLight(0xffb050, 4, radius * 30, 1.2);
  g.add(light);
  g.userData = { core, corona, light, uniforms, radius,
    update(t, s = 1, intensity = 1) {
      uniforms.uTime.value = t; uniforms.uIntensity.value = intensity;
      g.scale.setScalar(s);
      corona.material.rotation = t * 0.2;
      const pulse = 1 + Math.sin(t * 7.0) * 0.03 + Math.sin(t * 13.0) * 0.02;
      corona.scale.set(radius * 5.2 * pulse, radius * 5.2 * pulse, 1);
      light.intensity = 8e3 * intensity * s * s;
    } };
  return g;
}

// Disco de sol brillante (para tomas mirando al cielo)
export function makeSunDisc(size = 300) {
  const cc = document.createElement('canvas'); cc.width = cc.height = 512; const ctx = cc.getContext('2d');
  const gr = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,250,1)'); gr.addColorStop(0.2, 'rgba(255,248,215,0.85)');
  gr.addColorStop(0.45, 'rgba(255,230,160,0.28)'); gr.addColorStop(1, 'rgba(255,210,120,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(cc); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, color: new THREE.Color(3, 2.8, 2.4), fog: false }));
  s.scale.set(size, size, 1);
  return s;
}
