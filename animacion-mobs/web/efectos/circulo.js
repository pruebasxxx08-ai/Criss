// Círculo de runas brillante en el suelo. Se "dibuja" solo girando alrededor (revelado 0 -> 1).
import * as THREE from 'three';

export function crearCirculo(textura, diametro, color, densidadNiebla = 0.03) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    uniforms: {
      uMapa: { value: textura },
      uColor: { value: new THREE.Color(color) },
      uIntensidad: { value: 0 },
      uRevelado: { value: 0 },
      uGiro: { value: 0 },
      uNiebla: { value: densidadNiebla },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying float vProf;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vProf = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMapa; uniform vec3 uColor;
      uniform float uIntensidad, uRevelado, uGiro, uNiebla;
      varying vec2 vUv; varying float vProf;
      void main() {
        vec2 c = vUv - 0.5;
        float s = sin(uGiro), co = cos(uGiro);
        vec2 rc = vec2(c.x * co - c.y * s, c.x * s + c.y * co);
        float a = texture2D(uMapa, rc + 0.5).a;
        float ang = fract(atan(c.y, c.x) / 6.2831853 + 0.75);
        float m = clamp((uRevelado - ang) / 0.02, 0.0, 1.0);
        float borde = (uRevelado > 0.0 && uRevelado < 1.0) ? exp(-abs(uRevelado - ang) * 70.0) * 3.5 : 0.0;
        float niebla = exp(-uNiebla * uNiebla * vProf * vProf);
        gl_FragColor = vec4(uColor * a * uIntensidad * (m + borde) * niebla, 1.0);
      }`,
  });
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(diametro, diametro), mat);
  malla.rotation.x = -Math.PI / 2;
  malla.renderOrder = 2;
  malla.visible = false;
  return malla;
}

// Ángulo (en el mundo) del punto del círculo que se revela en la fracción f (0..1).
export function anguloRevelado(f) {
  const th = (f - 0.75) * Math.PI * 2;
  return { dx: Math.cos(th), dz: -Math.sin(th) };
}
