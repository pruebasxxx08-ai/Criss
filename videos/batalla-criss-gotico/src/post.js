// Post-procesado: render (MSAA) -> DOF opcional -> bloom -> tonemap -> grade final con downsample.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uSrcRes: { value: new THREE.Vector2(1, 1) },
    uVignette: { value: 0.35 },
    uSat: { value: 1.05 },
    uContrast: { value: 1.05 },
    uLift: { value: new THREE.Vector3(0, 0, 0) },
    uGain: { value: new THREE.Vector3(1, 1, 1) },
    uFlashColor: { value: new THREE.Vector3(1, 1, 1) },
    uFlash: { value: 0 },
    uChroma: { value: 0.0015 },
    uGrain: { value: 0.025 },
    uSeed: { value: 0 },
    uSpeed: { value: 0 },
    uSpeedCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uSpeedColor: { value: new THREE.Vector3(1, 1, 1) },
    uTime: { value: 0 },
    uFade: { value: 0 },
    uFadeColor: { value: new THREE.Vector3(0, 0, 0) },
    uRadial: { value: 0 },
    uRadialCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uGlitch: { value: 0 },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uTintAmt: { value: 0 },
    uSepia: { value: 0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform vec2 uRes; uniform vec2 uSrcRes;
    uniform float uVignette, uSat, uContrast, uFlash, uChroma, uGrain, uSeed, uSpeed, uTime, uFade, uRadial, uGlitch, uTintAmt, uSepia;
    uniform vec3 uLift, uGain, uFlashColor, uSpeedColor, uFadeColor, uTint;
    uniform vec2 uSpeedCenter, uRadialCenter;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uSeed*0.618) * 43758.5453); }
    float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
    vec3 samp(vec2 uv){
      // downsample con 4 taps bilineales (filtro caja ~ 2x2 en espacio de salida)
      vec2 px = 1.0 / uRes;
      vec2 o = px * 0.25;
      vec3 c = texture2D(tDiffuse, uv + vec2(-o.x,-o.y)).rgb + texture2D(tDiffuse, uv + vec2(o.x,-o.y)).rgb
             + texture2D(tDiffuse, uv + vec2(-o.x,o.y)).rgb + texture2D(tDiffuse, uv + vec2(o.x,o.y)).rgb;
      return c * 0.25;
    }
    void main(){
      vec2 uv = vUv;
      // glitch: bandas horizontales desplazadas + separación RGB
      float gShift = 0.0;
      if (uGlitch > 0.001) {
        float fr = floor(uTime * 30.0);
        float row = floor(uv.y * 36.0 + h1(fr) * 7.0);
        float n = h1(row * 1.7 + fr * 13.1);
        float big = step(0.72, n);
        uv.x += (h1(row * 5.3 + fr) - 0.5) * 0.16 * uGlitch * big;
        float blk = step(0.93, h1(floor(uv.y * 9.0) + fr * 3.7));
        uv.y += blk * (h1(fr + 2.0) - 0.5) * 0.04 * uGlitch;
        gShift = 0.012 * uGlitch * (0.4 + big);
      }
      // desenfoque radial (zoom blur) para impactos
      vec3 col;
      if (uRadial > 0.001) {
        vec3 acc = vec3(0.0); float tot = 0.0;
        vec2 dir = uv - uRadialCenter;
        for (int i = 0; i < 12; i++) {
          float k = float(i) / 11.0;
          vec2 suv = uv - dir * k * uRadial * 0.12;
          float wgt = 1.0 - k * 0.6;
          acc += texture2D(tDiffuse, suv).rgb * wgt; tot += wgt;
        }
        col = acc / tot;
      } else if (gShift > 0.0) {
        col = vec3(samp(uv + vec2(gShift, 0.0)).r, samp(uv).g, samp(uv - vec2(gShift, 0.0)).b);
      } else if (uChroma > 0.0001) {
        vec2 d = (uv - 0.5);
        float r = samp(uv + d * uChroma).r;
        vec3 g = samp(uv);
        float b = samp(uv - d * uChroma).b;
        col = vec3(r, g.g, b);
      } else {
        col = samp(uv);
      }
      // grade
      col = col * uGain + uLift * (1.0 - col);
      if (uSepia > 0.001) {
        float sl = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 sep = vec3(sl * 1.12 + 0.04, sl * 0.92 + 0.02, sl * 0.62);
        col = mix(col, sep, uSepia);
      }
      col = mix(col, col * uTint, uTintAmt);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col = (col - 0.5) * uContrast + 0.5;
      // líneas de velocidad estilo anime
      if (uSpeed > 0.001) {
        vec2 d = uv - uSpeedCenter; d.x *= uRes.x / uRes.y;
        float ang = atan(d.y, d.x);
        float rad = length(d);
        float slot = floor((ang + 3.14159) / 6.28318 * 140.0);
        float jitter = h1(slot + floor(uTime * 24.0) * 13.0);
        float width = fract((ang + 3.14159) / 6.28318 * 140.0);
        float line = step(0.55, jitter) * smoothstep(0.5, 0.45, abs(width - 0.5) + (1.0 - jitter) * 0.5);
        float inner = 0.18 + h1(slot * 3.1 + floor(uTime * 24.0)) * 0.22;
        float m = line * smoothstep(inner, inner + 0.25, rad);
        col = mix(col, uSpeedColor, m * uSpeed);
      }
      // viñeta
      vec2 vd = uv - 0.5; vd.x *= uRes.x / uRes.y;
      float vig = smoothstep(0.95, 0.25, length(vd));
      col *= mix(1.0, vig, uVignette);
      // grano
      col += (hash(uv * uRes + uSeed) - 0.5) * uGrain;
      // flash
      col = mix(col, uFlashColor, clamp(uFlash, 0.0, 1.0));
      col = mix(col, uFadeColor, clamp(uFade, 0.0, 1.0));
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`,
};

export class Post {
  constructor(renderer, outW, outH, ss = 1.5) {
    this.renderer = renderer;
    this.outW = outW; this.outH = outH; this.ss = ss;
    const w = Math.round(outW * ss), h = Math.round(outH * ss);
    this.w = w; this.h = h;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.setPixelRatio(1);
    this.composer.setSize(w, h);
    this.renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    this.composer.addPass(this.renderPass);
    this.bokeh = new BokehPass(new THREE.Scene(), new THREE.PerspectiveCamera(), { focus: 50, aperture: 0.002, maxblur: 0.01 });
    this.bokeh.enabled = false;
    this.composer.addPass(this.bokeh);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.6, 0.55, 0.85);
    this.composer.addPass(this.bloom);
    this.output = new OutputPass();
    this.composer.addPass(this.output);
    this.grade = new ShaderPass(GradeShader);
    this.grade.uniforms.uRes.value.set(outW, outH);
    this.grade.uniforms.uSrcRes.value.set(w, h);
    this.composer.addPass(this.grade);
    // El canvas final es del tamaño de salida
    renderer.setSize(outW, outH, false);
    // EffectComposer usa el tamaño de los RT; el último pase dibuja al canvas (outW x outH)
  }
  setScene(scene, camera) {
    this.renderPass.scene = scene; this.renderPass.camera = camera;
    this.bokeh.scene = scene; this.bokeh.camera = camera;
  }
  setDOF(enabled, focus = 50, aperture = 0.002, maxblur = 0.01) {
    this.bokeh.enabled = enabled;
    if (enabled) {
      this.bokeh.uniforms.focus.value = focus;
      this.bokeh.uniforms.aperture.value = aperture;
      this.bokeh.uniforms.maxblur.value = maxblur;
    }
  }
  render(dt = 1 / 60) {
    // ajustar viewport del último pase al tamaño del canvas
    this.composer.render(dt);
  }
}
