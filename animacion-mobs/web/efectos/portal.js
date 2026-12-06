// Efecto de invocación y desaparición en el lugar de cada mob (sirve para cualquier mob):
// círculo chico, grietas, rayo de luz, luz morada, espiral de magia, tierra que salta,
// y al desaparecer: chispas, humo y onda.
import * as THREE from 'three';
import { crearCirculo, anguloRevelado } from './circulo.js';
import * as TEX from '../motor/texturas.js';
import { azar, suave, pulso, tramo, easeOut, lerp, TAU } from '../motor/util.js';
import { rgb } from '../motor/particulas.js';

const TIERRA = ['#7a5636', '#6b4a2e', '#86603c', '#5e4128', '#5b9a33', '#4a7f29'];

export class Portal {
  constructor(ctx, { pos, aparece, desaparece, color, radio = 0.95, alto = 2.3, indice = 0 }) {
    const [x, z] = pos;
    this.ctx = ctx;
    this.x = x;
    this.z = z;
    this.s = aparece;
    this.d = desaparece;
    this.tRotura = desaparece + 0.12;
    this.alto = alto;
    this.indice = indice;
    const esc = ctx.escena;
    const r = (this.r = azar(500 + indice * 31));
    this.color = new THREE.Color(color);

    this.circulo = crearCirculo(TEX.circuloChico(), radio * 2, color, ctx.config.cielo.niebla);
    this.circulo.position.set(x, 0.016, z);
    esc.add(this.circulo);

    this.grietas = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 1.8),
      new THREE.MeshBasicMaterial({
        map: TEX.grietas(),
        transparent: true,
        depthWrite: false,
        opacity: 0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    this.grietas.rotation.set(-Math.PI / 2, 0, r() * TAU);
    this.grietas.position.set(x, 0.01, z);
    this.grietas.renderOrder = 1;
    esc.add(this.grietas);

    const matRayo = (k) =>
      new THREE.MeshBasicMaterial({
        map: TEX.degradadoRayo(),
        color: this.color.clone().multiplyScalar(k),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        opacity: 0,
      });
    this.rayo = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 6, 4, 1, true), matRayo(0.75));
    this.nucleo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.26, 6, 4, 1, true),
      matRayo(1).clone(),
    );
    this.nucleo.material.color.setRGB(1.1, 0.9, 1.3);
    for (const m of [this.rayo, this.nucleo]) {
      m.rotation.y = Math.PI / 4;
      m.position.set(x, 3, z);
      m.renderOrder = 6;
      m.visible = false;
      esc.add(m);
    }

    // luz baja y un poco al frente del mob (lo ilumina desde abajo, sin quemarle la cadera)
    const haciaCam = new THREE.Vector2(-x, 9 - z).normalize().multiplyScalar(0.65);
    this.luz = new THREE.PointLight(this.color, 0, 9, 2);
    this.luz.position.set(x + haciaCam.x, 0.28, z + haciaCam.y);
    esc.add(this.luz);

    this.onda = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: TEX.anillo(),
        color: this.color.clone().multiplyScalar(2.5),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
      }),
    );
    this.onda.rotation.x = -Math.PI / 2;
    this.onda.position.set(x, 0.04, z);
    this.onda.renderOrder = 6;
    this.onda.visible = false;
    esc.add(this.onda);

    this._particulas();
  }

  _particulas() {
    const P = this.ctx.particulas;
    const r = this.r;
    const { x, z, s, alto } = this;
    const magia = (k) => [this.color.r * k, this.color.g * k, this.color.b * k];

    // Chispas que brotan del borde mientras el círculo se dibuja
    for (let k = 0; k < 26; k++) {
      const f = k / 26;
      const { dx, dz } = anguloRevelado(f);
      P.agregar('brillo', {
        t0: s - 0.55 + f * 0.4,
        vida: r.rango(0.35, 0.65),
        pos: [x + dx * 0.92, 0.04, z + dz * 0.92],
        vel: [dx * 0.3, r.rango(0.8, 1.6), dz * 0.3],
        tam: [0.06, 0.03],
        color: magia(5),
      });
    }

    // Espiral de magia que sube
    for (let k = 0; k < 90; k++) {
      const a0 = r() * TAU;
      const w = r.rango(5, 8.5) * r.signo();
      const rad0 = r.rango(0.55, 1.0);
      const hMax = r.rango(2.2, 3.8);
      P.agregar('brillo', {
        t0: s - 0.5 + (k / 90) * 1.05,
        vida: r.rango(0.6, 0.95),
        tam: [r.rango(0.05, 0.08), 0.025],
        color: r() < 0.25 ? [3.5, 3.2, 4] : magia(4.5),
        giro: [3, 4, 2],
        mover: (tau, u, out) => {
          const a = a0 + w * tau;
          const rad = rad0 * (1 - 0.72 * u);
          out.set(x + Math.cos(a) * rad, 0.05 + hMax * (0.35 * u + 0.65 * u * u), z + Math.sin(a) * rad);
        },
      });
    }

    // Tierra y pasto que saltan cuando sale el mob
    for (let k = 0; k < 36; k++) {
      const a = r() * TAU;
      const sp = r.rango(0.5, 1.9);
      P.agregar('solido', {
        t0: s + r.rango(0.0, 0.2),
        vida: r.rango(0.75, 1.15),
        pos: [x + Math.cos(a) * r.rango(0, 0.4), 0.05, z + Math.sin(a) * r.rango(0, 0.4)],
        vel: [Math.cos(a) * sp, r.rango(2.6, 5.6), Math.sin(a) * sp],
        acel: [0, -15, 0],
        tam: [r.rango(0.07, 0.14), r.rango(0.05, 0.1)],
        color: rgb(r.elegir(TIERRA)),
        giro: [r.rango(-9, 9), r.rango(-9, 9), r.rango(-9, 9)],
        rot0: [r() * 3, r() * 3, r() * 3],
        forma: (u) => 1 - suave(0.8, 1, u),
      });
    }

    // Polvito al aterrizar
    for (let k = 0; k < 16; k++) {
      const a = r() * TAU;
      P.agregar('humo', {
        t0: s + 0.92 + r.rango(0, 0.06),
        vida: r.rango(0.6, 1.0),
        pos: [x + Math.cos(a) * 0.3, 0.06, z + Math.sin(a) * 0.3],
        vel: [Math.cos(a) * r.rango(0.6, 1.4), r.rango(0.1, 0.4), Math.sin(a) * r.rango(0.6, 1.4)],
        arrastre: 3,
        tam: [0.1, 0.22],
        color: rgb('#6f6250'),
        alfa: 0.55,
        forma: (u) => suave(0, 0.1, u),
      });
    }

    // Ascuas moradas mientras el mob está vivo
    for (let t0 = s + 1.0; t0 < this.d; t0 += r.rango(0.12, 0.26)) {
      const a = r() * TAU;
      const rr = Math.sqrt(r()) * 0.85;
      P.agregar('brillo', {
        t0,
        vida: r.rango(1.1, 1.8),
        pos: [x + Math.cos(a) * rr, 0.05, z + Math.sin(a) * rr],
        vel: [r.rango(-0.08, 0.08), r.rango(0.35, 0.8), r.rango(-0.08, 0.08)],
        tam: [0.045, 0.02],
        color: magia(3),
        giro: [2, 3, 1],
      });
    }

    // ---- Desaparición: chispas y humo ----
    const tr = this.tRotura;
    for (let k = 0; k < 70; k++) {
      const a = r() * TAU;
      const rr = Math.sqrt(r()) * 0.35;
      const y = r.rango(0.15, alto);
      P.agregar('brillo', {
        t0: tr + r.rango(-0.05, 0.25),
        vida: r.rango(0.6, 1.25),
        pos: [x + Math.cos(a) * rr, y, z + Math.sin(a) * rr],
        vel: [Math.cos(a) * r.rango(0.6, 1.8), r.rango(0.8, 2.6), Math.sin(a) * r.rango(0.6, 1.8)],
        arrastre: 1.8,
        acel: [0, 0.8, 0],
        tam: [r.rango(0.05, 0.08), 0.02],
        color: r() < 0.3 ? [3.2, 3, 3.6] : magia(4.5),
        giro: [4, 5, 3],
      });
    }
    // "Puf" de humo claro (como cuando muere un mob)
    for (let k = 0; k < 34; k++) {
      const a = r() * TAU;
      const rr = Math.sqrt(r()) * 0.4;
      const y = r.rango(0.1, alto * 0.95);
      const morado = r() < 0.3;
      P.agregar('humo', {
        t0: tr + r.rango(-0.04, 0.2),
        vida: r.rango(0.7, 1.2),
        pos: [x + Math.cos(a) * rr, y, z + Math.sin(a) * rr],
        vel: [Math.cos(a) * r.rango(0.4, 1.0), r.rango(0.3, 1.0), Math.sin(a) * r.rango(0.4, 1.0)],
        arrastre: 1.8,
        acel: [0, 0.5, 0],
        tam: [r.rango(0.16, 0.3), r.rango(0.42, 0.66)],
        color: morado ? rgb('#8a77ad') : rgb('#dcd8e8'),
        alfa: morado ? 0.5 : 0.55,
        giro: [r.rango(-1, 1), r.rango(-1, 1), r.rango(-1, 1)],
        rot0: [r() * 3, r() * 3, r() * 3],
        forma: (u) => suave(0, 0.12, u) * (1 - 0.25 * u),
      });
    }
  }

  actualizar(t) {
    const { s, d, tRotura: tr } = this;
    const revelado = tramo(t, s - 0.55, s - 0.15);
    const vivo = t < tr ? 1 : 1 - suave(tr, tr + 0.8, t);
    const latido = 0.85 + 0.15 * Math.sin(t * 3.1 + this.x * 2);
    const flashSale = pulso(t, s - 0.25, s, s + 0.85, s + 1.4);
    const flashMuere = pulso(t, d, d + 0.06, tr + 0.04, tr + 0.6);

    const u = this.circulo.material.uniforms;
    u.uRevelado.value = revelado;
    u.uIntensidad.value = suave(s - 0.6, s - 0.4, t) * (0.7 * latido * vivo + 1.5 * flashSale + 2.5 * flashMuere);
    u.uGiro.value = t * 0.35 + this.indice;
    this.circulo.visible = t > s - 0.6 && t < tr + 1.0;

    const g = suave(s - 0.4, s - 0.05, t) * (1 - suave(s + 1.5, s + 3.0, t));
    this.grietas.material.opacity = g * 0.9;
    this.grietas.visible = g > 0.001;

    const kr = pulso(t, s - 0.35, s - 0.05, s + 0.3, s + 1.1);
    for (const m of [this.rayo, this.nucleo]) {
      m.material.opacity = kr;
      m.visible = kr > 0.001;
      const sy = 0.35 + 0.65 * suave(s - 0.35, s + 0.05, t);
      const sx = 1 + 0.35 * (1 - kr);
      m.scale.set(sx, sy, sx);
      m.position.y = 3 * sy;
    }

    this.luz.intensity =
      (t > s - 0.6 ? 1 : 0) * (0.25 * latido * vivo * suave(s - 0.6, s - 0.2, t) + 12 * flashSale * kr + 20 * flashMuere);

    // onda en el suelo: al aterrizar y al desaparecer
    let uOnda = -1;
    if (t >= s + 0.9 && t < s + 1.6) uOnda = tramo(t, s + 0.9, s + 1.55);
    else if (t >= tr && t < tr + 0.7) uOnda = tramo(t, tr, tr + 0.65);
    this.onda.visible = uOnda >= 0;
    if (uOnda >= 0) {
      const e = lerp(0.8, 4.2, easeOut(uOnda));
      this.onda.scale.set(e, e, 1);
      this.onda.material.opacity = Math.pow(1 - uOnda, 1.6);
    }
  }

  eventosAudio() {
    return [
      { t: this.s - 0.55, tipo: 'portal', pos: [this.x, 0.3, this.z], indice: this.indice },
      { t: this.tRotura, tipo: 'puf', pos: [this.x, 1.1, this.z], indice: this.indice },
    ];
  }
}
