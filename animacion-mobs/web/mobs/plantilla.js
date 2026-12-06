// =====================================================================
//   PLANTILLA PARA UN MOB NUEVO  (zombie, creeper, araña, lo que quieras)
// =====================================================================
//  1) Copia este archivo, por ejemplo como web/mobs/zombie.js, y cambia
//     el nombre de la clase (MobPlantilla -> Zombie).
//  2) Cambia colores, piezas del cuerpo (en pixeles) y el movimiento en posar(t).
//  3) Regístralo en web/mobs/index.js:   zombie: Zombie,
//  4) Úsalo en web/config.js:  { tipo: 'zombie', pos: [x, z], aparece: 1, desaparece: 8 }
//
//  Lo que ya hace todo solo (no tienes que programarlo):
//   - el círculo, el rayo y las partículas al aparecer (efectos/portal.js)
//   - mostrar el mob a su tiempo
//   - el destello y romperse en pedazos al desaparecer (mobs/base.js)
//
//  Tal como está, ya funciona: es un muñeco de bloques que sale de la tierra,
//  levanta los brazos al frente y mira a la cámara. Pruébalo con  tipo: 'plantilla'.
// =====================================================================
import * as THREE from 'three';
import { Mob } from './base.js';
import { cajaPx, PX } from '../motor/voxel.js';
import { lienzo, aTextura } from '../motor/texturas.js';
import { azar, tramo, suave, pulso, easeOut, difAngulo } from '../motor/util.js';

const ALTO = 32 * PX; // 32 pixeles = 2 bloques (1 bloque = 16 pixeles)

// Textura de 16x16 con pixeles de varios tonos (para que no se vea plano).
function texturaPixeles(colores, semilla) {
  const r = azar(semilla);
  return aTextura(
    lienzo(16, 16, (px) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, colores[Math.floor(r() * colores.length)]);
    }),
    { repetir: true },
  );
}

export class MobPlantilla extends Mob {
  constructor(ctx, cfg, indice) {
    super(ctx, cfg, indice);
    this.alto = ALTO; // el portal usa esto para el tamaño del rayo

    // ---- 1) Materiales ----  (this.material(...) hace que brillen en el destello final)
    const mat = (colores, semilla) =>
      this.material(new THREE.MeshStandardMaterial({ map: texturaPixeles(colores, semilla), roughness: 0.9 }));
    const piel = mat(['#6e8a5c', '#647f53', '#789566', '#5d774d'], 1);
    const camisa = mat(['#5a4a3b', '#514233', '#655343', '#4a3c2f'], 2);
    const pantalon = mat(['#3b3f52', '#343848', '#43485c'], 3);
    const ojo = this.material(
      new THREE.MeshStandardMaterial({ color: '#160a22', emissive: this.colorMagia, emissiveIntensity: 2.5 }),
    );

    // ---- 2) Piezas del cuerpo ----
    // grupo(): un punto de giro (articulación).  pieza(): una caja en pixeles colgada de ese punto.
    // ancla [0, 1, 0] = la caja cuelga hacia abajo; [0, -1, 0] = la caja sube desde el punto.
    const grupo = (padre, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x * PX, y * PX, z * PX);
      padre.add(g);
      return g;
    };
    const pieza = (padre, w, h, d, material, ancla, x = 0, y = 0, z = 0) => {
      const m = this.parte(new THREE.Mesh(cajaPx(w, h, d, { ancla, desfase: [x * 3, y * 5] }), material), padre);
      m.position.set(x * PX, y * PX, z * PX);
      return m;
    };

    this.piernaI = grupo(this.raiz, -2, 12, 0);
    this.piernaD = grupo(this.raiz, 2, 12, 0);
    pieza(this.piernaI, 4, 12, 4, pantalon, [0, 1, 0]);
    pieza(this.piernaD, 4, 12, 4, pantalon, [0, 1, 0]);

    this.cadera = grupo(this.raiz, 0, 12, 0);
    pieza(this.cadera, 8, 12, 4, camisa, [0, -1, 0]);

    this.cuello = grupo(this.cadera, 0, 12, 0);
    pieza(this.cuello, 8, 8, 8, piel, [0, -1, 0]);
    pieza(this.cuello, 2, 1, 0.5, ojo, [0, 0, 0], -2, 4.5, 4.1);
    pieza(this.cuello, 2, 1, 0.5, ojo, [0, 0, 0], 2, 4.5, 4.1);

    this.hombroI = grupo(this.cadera, -6, 12, 0);
    this.hombroD = grupo(this.cadera, 6, 12, 0);
    pieza(this.hombroI, 4, 12, 4, piel, [0, 1, 0]);
    pieza(this.hombroD, 4, 12, 4, piel, [0, 1, 0]);

    this.prepararRestos(); // siempre al final: prepara los pedazos para cuando desaparezca
  }

  // ---- 3) Movimiento: dónde está cada pieza en el segundo t ----
  // Debe depender SOLO de t (así cualquier cuadro se puede dibujar en cualquier orden).
  posar(t) {
    const s = this.aparece;
    const d = this.desaparece;
    const cam = this.ctx.camaraEn(t).pos;

    // sale de la tierra en 0.9 s y da un saltito al llegar
    const sube = easeOut(tramo(t, s, s + 0.9));
    const salto = Math.sin(Math.PI * tramo(t, s + 0.62, s + 0.95)) * 0.12;
    this.raiz.position.set(this.x, -ALTO * this.escala * 1.1 * (1 - sube) + salto, this.z);

    // gira hacia la cámara
    const yawCam = Math.atan2(cam.x - this.x, cam.z - this.z);
    const mira = suave(s + 0.8, s + 1.8, t);
    const yawInicio = Math.atan2(-this.x, 9 - this.z);
    this.raiz.rotation.set(0, yawInicio + difAngulo(yawInicio, yawCam) * mira * 0.7, 0);

    // brazos al frente con un balanceo; tiemblan justo antes de desaparecer
    const brazos = suave(s + 0.7, s + 1.5, t);
    const balanceo = Math.sin(t * 2.3 + this.indice) * 0.1;
    const tiembla = pulso(t, d - 0.3, d - 0.1, d, d + 0.12) * Math.sin(t * 70) * 0.08;
    this.hombroI.rotation.set((-Math.PI / 2) * brazos + balanceo + tiembla, 0, 0.05);
    this.hombroD.rotation.set((-Math.PI / 2) * brazos - balanceo - tiembla, 0, -0.05);

    // respira, se ladea un poco y mueve la cabeza
    this.cadera.rotation.set(0.04 * Math.sin(t * 1.7 + this.indice), 0, 0.035 * Math.sin(t * 1.1 + this.indice));
    this.cuello.rotation.set(0.1 * Math.sin(t * 1.3), 0.4 * Math.sin(t * 0.8 + this.indice * 2) * mira, 0);
    this.piernaI.rotation.set(0.05 * Math.sin(t * 1.7), 0, 0);
    this.piernaD.rotation.set(-0.05 * Math.sin(t * 1.7), 0, 0);
  }

  // ---- 4) Sonidos ---- (los nombres están en web/audio/sonido.js, en SONIDOS)
  eventosAudio() {
    const p = [this.x, 1.0, this.z];
    return [
      { t: this.aparece, tipo: 'emerger', pos: p, indice: this.indice },
      { t: this.aparece + 0.93, tipo: 'aterrizar', pos: [this.x, 0.2, this.z] },
      { t: this.tRotura, tipo: 'derrumbe', pos: p },
    ];
  }
}
