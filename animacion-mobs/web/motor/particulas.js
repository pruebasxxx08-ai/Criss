// Sistema de partículas sin estado: la posición de cada partícula se calcula
// directamente con el tiempo. Así cualquier cuadro se puede renderizar en cualquier orden.
import * as THREE from 'three';
import { suave } from './util.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

function materialConAlfa(base) {
  base.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float instanceAlpha;\nvarying float vAlfa;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlfa = instanceAlpha;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAlfa;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vAlfa;');
  };
  base.customProgramCacheKey = () => 'particulaAlfa';
  return base;
}

/**
 * Tipos de partícula:
 *  - 'brillo': cubitos que brillan (magia, chispas, luciérnagas). Se suman a la luz.
 *  - 'solido': cubitos con luz y sombra (tierra, huesos rotos).
 *  - 'humo':   cubitos semitransparentes (humo).
 */
export class SistemaParticulas {
  constructor(escena, max = 9000) {
    this.listas = { brillo: [], solido: [], humo: [] };
    this.mallas = {
      brillo: this._crear(
        escena,
        new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }),
        max,
        false,
      ),
      solido: this._crear(escena, new THREE.MeshStandardMaterial({ roughness: 0.9 }), max, false),
      humo: this._crear(
        escena,
        materialConAlfa(
          new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, emissive: new THREE.Color(0.012, 0.01, 0.02) }),
        ),
        max / 3,
        true,
      ),
    };
  }

  _crear(escena, mat, max, conAlfa) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    if (conAlfa) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('instanceAlpha', a);
    }
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, _c.setRGB(1, 1, 1));
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.count = 0;
    m.frustumCulled = false;
    m.renderOrder = conAlfa ? 5 : 4;
    escena.add(m);
    return m;
  }

  /**
   * p = {
   *   t0, vida,                 // cuándo nace y cuánto dura (segundos)
   *   pos:[x,y,z], vel:[x,y,z], acel:[x,y,z], arrastre,
   *   tam:[inicio, fin], color:[r,g,b] (puede pasar de 1 para que brille), alfa,
   *   giro:[x,y,z] (rad/s), rot0:[x,y,z],
   *   mover(τ, u, salida)  -> opcional, para trayectorias especiales
   *   brillo(τ, u) -> opcional, multiplica el color
   * }
   */
  agregar(tipo, p) {
    p.rot0 ??= [0, 0, 0];
    p.giro ??= [0, 0, 0];
    p.acel ??= [0, 0, 0];
    p.vel ??= [0, 0, 0];
    p.alfa ??= 1;
    p.tam ??= [0.08, 0.08];
    this.listas[tipo].push(p);
  }

  actualizar(t) {
    for (const tipo of Object.keys(this.listas)) {
      const malla = this.mallas[tipo];
      const alfas = malla.geometry.attributes.instanceAlpha;
      let n = 0;
      for (const p of this.listas[tipo]) {
        const tau = t - p.t0;
        if (tau < 0 || tau > p.vida) continue;
        const u = tau / p.vida;
        if (p.mover) {
          p.mover(tau, u, _p);
        } else {
          const f = p.arrastre ? (1 - Math.exp(-p.arrastre * tau)) / p.arrastre : tau;
          _p.set(
            p.pos[0] + p.vel[0] * f + 0.5 * p.acel[0] * tau * tau,
            p.pos[1] + p.vel[1] * f + 0.5 * p.acel[1] * tau * tau,
            p.pos[2] + p.vel[2] * f + 0.5 * p.acel[2] * tau * tau,
          );
        }
        // tamaño: aparece rápido y se encoge al final
        const forma = p.forma ? p.forma(u) : suave(0, 0.08, u) * (1 - suave(0.65, 1, u));
        const tam = (p.tam[0] + (p.tam[1] - p.tam[0]) * u) * forma;
        if (tam <= 0.0001) continue;
        _e.set(p.rot0[0] + p.giro[0] * tau, p.rot0[1] + p.giro[1] * tau, p.rot0[2] + p.giro[2] * tau);
        _q.setFromEuler(_e);
        _s.set(tam, tam, tam);
        _m.compose(_p, _q, _s);
        malla.setMatrixAt(n, _m);
        const b = p.brillo ? p.brillo(tau, u) : 1;
        _c.setRGB(p.color[0] * b, p.color[1] * b, p.color[2] * b);
        malla.setColorAt(n, _c);
        if (alfas) alfas.setX(n, p.alfa * (1 - suave(0.4, 1, u)));
        n++;
        if (n >= malla.instanceMatrix.count) break;
      }
      malla.count = n;
      malla.instanceMatrix.needsUpdate = true;
      malla.instanceColor.needsUpdate = true;
      if (alfas) alfas.needsUpdate = true;
    }
  }
}

// Convierte '#rrggbb' a [r,g,b] lineal (multiplicado por k para que brille).
export function rgb(hex, k = 1) {
  const c = new THREE.Color(hex);
  return [c.r * k, c.g * k, c.b * k];
}
