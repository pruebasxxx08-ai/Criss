// Motor: renderizador, luces, cielo, niebla y efectos de imagen (brillo, viñeta).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RAD, azar } from './util.js';
import { luna, halo } from './texturas.js';

// Dirección desde un ángulo horizontal (desde +Z hacia +X) y una elevación, en grados.
export function direccion(az, el) {
  return new THREE.Vector3(
    Math.sin(az * RAD) * Math.cos(el * RAD),
    Math.sin(el * RAD),
    Math.cos(az * RAD) * Math.cos(el * RAD),
  );
}

const PasoFinal = {
  uniforms: {
    tDiffuse: { value: null },
    uFundido: { value: 1 },
    uTiempo: { value: 0 },
    uRes: { value: new THREE.Vector2(1920, 1080) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uFundido; uniform float uTiempo; uniform vec2 uRes;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = vUv - 0.5; d.x *= uRes.x / uRes.y;
      float v = smoothstep(1.1, 0.3, length(d));
      c.rgb *= mix(0.5, 1.0, v);
      float g = hash(floor(vUv * uRes) + fract(uTiempo * 7.13) * 91.7) - 0.5;
      c.rgb += g * 0.014;
      c.rgb *= uFundido;
      gl_FragColor = vec4(c.rgb, 1.0);
    }`,
};

export function crearMotor(cfg) {
  const { ancho: W, alto: H } = cfg;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = cfg.exposicion ?? 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const escena = new THREE.Scene();
  const colorNiebla = new THREE.Color(cfg.cielo.horizonte);
  escena.fog = new THREE.FogExp2(colorNiebla, cfg.cielo.niebla);

  const camara = new THREE.PerspectiveCamera(cfg.camara.fov, W / H, 0.05, 900);
  escena.add(camara);

  // ---- Luces ----
  const dirLuz = direccion(cfg.cielo.lunaLuz[0], cfg.cielo.lunaLuz[1]);
  const lunaLuz = new THREE.DirectionalLight(cfg.cielo.colorLuna, cfg.cielo.intensidadLuna);
  lunaLuz.position.copy(dirLuz).multiplyScalar(45);
  lunaLuz.castShadow = true;
  lunaLuz.shadow.mapSize.set(2048, 2048);
  const sc = lunaLuz.shadow.camera;
  sc.left = -17;
  sc.right = 17;
  sc.top = 17;
  sc.bottom = -17;
  sc.near = 1;
  sc.far = 100;
  lunaLuz.shadow.bias = -0.0004;
  lunaLuz.shadow.normalBias = 0.025;
  lunaLuz.shadow.radius = 2;
  escena.add(lunaLuz);
  escena.add(lunaLuz.target);

  const hemi = new THREE.HemisphereLight(cfg.cielo.luzCielo, cfg.cielo.luzSuelo, cfg.cielo.intensidadAmbiente);
  escena.add(hemi);

  // Luz de relleno de frente, sin sombras: para que los huesos se vean blancos aunque la luna esté atrás.
  if (cfg.cielo.relleno) {
    const r = cfg.cielo.relleno;
    const relleno = new THREE.DirectionalLight(r.color, r.intensidad);
    relleno.position.copy(direccion(r.dir[0], r.dir[1])).multiplyScalar(30);
    escena.add(relleno);
  }

  // ---- Cielo (cúpula con degradado) ----
  const dirLuna = direccion(cfg.cielo.lunaVisible[0], cfg.cielo.lunaVisible[1]);
  const cielo = new THREE.Mesh(
    new THREE.SphereGeometry(700, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uHorizonte: { value: colorNiebla.clone() },
        uCenit: { value: new THREE.Color(cfg.cielo.cenit) },
        uLunaDir: { value: dirLuna },
        uLunaColor: { value: new THREE.Color(cfg.cielo.colorLuna) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uHorizonte, uCenit, uLunaDir, uLunaColor;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 col = mix(uHorizonte, uCenit, smoothstep(0.0, 0.6, d.y));
          float m = max(dot(d, uLunaDir), 0.0);
          col += uLunaColor * (pow(m, 90.0) * 0.22 + pow(m, 10.0) * 0.025);
          if (d.y < 0.0) col = uHorizonte;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  cielo.renderOrder = -10;
  cielo.frustumCulled = false;
  escena.add(cielo);

  // Estrellas (puntitos cuadrados)
  {
    const r = azar(5);
    const pos = [];
    const col = [];
    for (let i = 0; i < 1400; i++) {
      const az = r() * 360;
      const el = 6 + Math.pow(r(), 0.7) * 84;
      const d = direccion(az, el).multiplyScalar(640);
      pos.push(d.x, d.y, d.z);
      const b = 0.25 + Math.pow(r(), 3) * 1.6;
      col.push(b * 0.85, b * 0.9, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const estrellas = new THREE.Points(
      g,
      new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false }),
    );
    estrellas.renderOrder = -9;
    estrellas.frustumCulled = false;
    escena.add(estrellas);
  }

  // Luna pixelada + halo
  const k = cfg.cielo.brilloLuna;
  const lunaMalla = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: luna(), transparent: true, fog: false, depthWrite: false, color: new THREE.Color(k, k, k * 1.05) }),
  );
  const haloMalla = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: halo(),
      transparent: true,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: new THREE.Color(cfg.cielo.colorLuna).multiplyScalar(0.16),
    }),
  );
  const distLuna = 600;
  const tamLuna = 2 * distLuna * Math.tan((cfg.cielo.tamLuna / 2) * RAD);
  lunaMalla.scale.setScalar(tamLuna);
  haloMalla.scale.setScalar(tamLuna * 4);
  lunaMalla.position.copy(dirLuna).multiplyScalar(distLuna);
  haloMalla.position.copy(dirLuna).multiplyScalar(distLuna + 5);
  lunaMalla.renderOrder = -8;
  haloMalla.renderOrder = -7;
  escena.add(lunaMalla, haloMalla);

  // ---- Efectos de imagen ----
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: cfg.msaa ?? 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(escena, camara));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), cfg.brillo.fuerza, cfg.brillo.radio, cfg.brillo.umbral);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const final = new ShaderPass(PasoFinal);
  final.uniforms.uRes.value.set(W, H);
  composer.addPass(final);

  return {
    renderer,
    escena,
    camara,
    canvas: renderer.domElement,
    lunaLuz,
    seguirCamara() {
      lunaMalla.lookAt(camara.position);
      haloMalla.lookAt(camara.position);
      // el cielo y la luna siguen a la cámara (están "infinitamente" lejos)
      cielo.position.copy(camara.position);
    },
    post(t, fundido) {
      final.uniforms.uFundido.value = fundido;
      final.uniforms.uTiempo.value = t;
    },
    render() {
      composer.render();
    },
  };
}
