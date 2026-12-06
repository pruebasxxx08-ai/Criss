// Base para cualquier mob. Se encarga de:
//  - aparecer / esconderse según el tiempo
//  - el destello al desaparecer
//  - deshacer el cuerpo en pedazos que salen volando y se encogen
// Cada mob nuevo (zombie, creeper, araña...) solo tiene que construir su cuerpo
// y escribir su método posar(t).
import * as THREE from 'three';
import { azar, suave, pulso, tramo, easeIn, lerp } from '../motor/util.js';

const _c = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _blanco = new THREE.Color(1, 1, 1);

export class Mob {
  constructor(ctx, cfg, indice) {
    this.ctx = ctx;
    this.cfg = cfg;
    this.indice = indice;
    this.rnd = azar(1000 + indice * 77);
    this.x = cfg.pos[0];
    this.z = cfg.pos[1];
    this.aparece = cfg.aparece;
    this.desaparece = cfg.desaparece;
    this.tRotura = cfg.desaparece + 0.12; // momento en que se rompe en pedazos
    this.escala = cfg.escala ?? 1;
    this.alto = 2; // los mobs lo cambian
    this.raiz = new THREE.Group();
    this.raiz.position.set(this.x, 0, this.z);
    this.raiz.scale.setScalar(this.escala);
    ctx.escena.add(this.raiz);
    this.partes = [];
    this.flash = { value: new THREE.Color(0, 0, 0) };
    this.colorMagia = new THREE.Color(ctx.config.colorMagia);
  }

  // Registra un material para que pueda brillar en el destello.
  material(mat) {
    const flash = this.flash;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uFlash = flash;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uFlash;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uFlash;');
    };
    mat.customProgramCacheKey = () => 'mobFlash';
    return mat;
  }

  // Registra una pieza del cuerpo (se convierte en pedazo al desaparecer).
  parte(malla, padre, sombra = true) {
    malla.castShadow = sombra;
    malla.receiveShadow = true;
    padre.add(malla);
    this.partes.push(malla);
    return malla;
  }

  prepararRestos() {
    const r = azar(3000 + this.indice * 13);
    this.restos = this.partes.map((p) => {
      const m = new THREE.Mesh(p.geometry, p.material);
      m.castShadow = true;
      m.visible = false;
      this.ctx.escena.add(m);
      return {
        malla: m,
        origen: p,
        eje: new THREE.Vector3(r.rango(-1, 1), r.rango(-1, 1), r.rango(-1, 1)).normalize(),
        velGiro: r.rango(4, 11) * r.signo(),
        r1: r(),
        r2: r(),
        r3: r(),
      };
    });
  }

  _capturarRestos() {
    this.posar(this.tRotura);
    this.raiz.updateMatrixWorld(true);
    const centro = new THREE.Vector3(this.x, this.alto * this.escala * 0.5, this.z);
    for (const d of this.restos) {
      d.p = new THREE.Vector3();
      d.q = new THREE.Quaternion();
      d.s = new THREE.Vector3();
      d.origen.matrixWorld.decompose(d.p, d.q, d.s);
      d.origen.geometry.computeBoundingBox();
      d.centro = d.origen.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(d.origen.matrixWorld);
      const dir = d.centro.clone().sub(centro);
      dir.y *= 0.4;
      if (dir.lengthSq() < 1e-6) dir.set(d.r1 - 0.5, 0, d.r2 - 0.5);
      dir.normalize();
      d.vel = dir.multiplyScalar(lerp(0.6, 1.9, d.r1)).add(new THREE.Vector3(0, lerp(0.7, 2.1, d.r2), 0));
    }
  }

  _actualizarRestos(t) {
    const tau = t - this.tRotura;
    for (const d of this.restos) {
      const k = 1 - easeIn(tramo(tau, 0.05 + d.r3 * 0.12, 0.55 + d.r3 * 0.35));
      d.malla.visible = k > 0.002;
      if (!d.malla.visible) continue;
      _q.setFromAxisAngle(d.eje, d.velGiro * tau);
      _v.copy(d.p).sub(d.centro).applyQuaternion(_q).multiplyScalar(k);
      _c.copy(d.vel).multiplyScalar(tau - 0.32 * tau * tau);
      _c.y += 0.7 * tau * tau;
      d.malla.position.copy(d.centro).add(_v).add(_c);
      d.malla.quaternion.copy(_q).multiply(d.q);
      d.malla.scale.copy(d.s).multiplyScalar(k);
    }
  }

  actualizar(t) {
    if (t < this.tRotura) {
      const visible = t >= this.aparece - 0.05;
      this.raiz.visible = visible;
      if (visible) {
        this.posar(t);
        this.raiz.updateMatrixWorld(true);
      }
      for (const d of this.restos) d.malla.visible = false;
    } else {
      if (!this._restosListos) {
        this._capturarRestos();
        this._restosListos = true;
      }
      this.raiz.visible = false;
      this._actualizarRestos(t);
    }
    // destello morado-blanco al desaparecer
    const f = pulso(t, this.desaparece, this.desaparece + 0.05, this.tRotura, this.tRotura + 0.55);
    this.flash.value.copy(this.colorMagia).lerp(_blanco, 0.45).multiplyScalar(f * 1.7);
  }

  // Los mobs sobrescriben esto:
  posar() {}
  eventosAudio() {
    return [];
  }
}
