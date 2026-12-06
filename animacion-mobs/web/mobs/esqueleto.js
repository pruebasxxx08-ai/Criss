// ESQUELETO de bloques con arco.
// Medidas en pixeles (1 bloque = 16 px). Mide 36 px de alto (2.25 bloques).
//
// Acciones que entiende (en config.js):
//   ['mirar', segundo]     -> voltea la cabeza (y un poco el cuerpo) hacia la cámara
//   ['apuntar', segundo]   -> levanta el arco, pone flecha y tensa la cuerda
//   ['disparar', segundo]  -> suelta la flecha hacia la cámara (y vuelve a cargar)
//   ['bajar', segundo]     -> baja el arco
import * as THREE from 'three';
import { Mob } from './base.js';
import { cajaPx, PX, geometriaVoxeles } from '../motor/voxel.js';
import * as TEX from '../motor/texturas.js';
import { clamp, lerp, tramo, suave, pulso, easeOut, easeInOut, ruido, difAngulo, TAU } from '../motor/util.js';
import { rgb } from '../motor/particulas.js';

const ALTO = 36 * PX;
const HOMBRO_I = new THREE.Vector3(5 * PX, 11 * PX, -0.5 * PX);
const HOMBRO_D = new THREE.Vector3(-5 * PX, 11 * PX, -0.5 * PX);
const LARGO_BRAZO = 5 * PX;
const LARGO_ANTEBRAZO = 5.5 * PX;
const ANCLA_CUERDA = new THREE.Vector3(1.6 * PX, 13 * PX, 3.3 * PX); // donde jala la cuerda (frente a la barbilla)
const PUNTA_ARRIBA = new THREE.Vector3(0, 9.4 * PX, -3 * PX);
const PUNTA_ABAJO = new THREE.Vector3(0, -9.4 * PX, -3 * PX);
const HUESOS = ['#e3dfcf', '#d4cfbd', '#c9c3b0', '#ece8da'];

// Temporales (para no crear objetos en cada cuadro)
const _m = new THREE.Matrix4();
const _e = new THREE.Euler();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _Y = new THREE.Vector3(0, 1, 0);
const _Z = new THREE.Vector3(0, 0, 1);

// Cinemática inversa de 2 huesos: pone la mano en "objetivo".
// Devuelve el ángulo del codo y escribe la rotación del brazo en outQ (espacio del torso).
function ik(hombro, objetivo, a, b, polo, outQ) {
  const D = new THREE.Vector3().subVectors(objetivo, hombro);
  let c = D.length();
  const dir = D.divideScalar(c || 1);
  c = clamp(c, Math.abs(a - b) + 1e-4, a + b - 1e-4);
  const alfa = Math.acos(clamp((a * a + c * c - b * b) / (2 * a * c), -1, 1));
  const pp = polo.clone().addScaledVector(dir, -polo.dot(dir)).normalize();
  const u = dir.clone().multiplyScalar(Math.cos(alfa)).addScaledVector(pp, Math.sin(alfa));
  const codo = hombro.clone().addScaledVector(u, a);
  const mano = hombro.clone().addScaledVector(dir, c);
  const f = mano.sub(codo).normalize();
  const ey = u.clone().negate();
  const ex = new THREE.Vector3().crossVectors(u, f);
  if (ex.lengthSq() < 1e-8) ex.crossVectors(u, pp);
  ex.normalize();
  const ez = new THREE.Vector3().crossVectors(ex, ey);
  _m.makeBasis(ex, ey, ez);
  outQ.setFromRotationMatrix(_m);
  return Math.atan2(-f.dot(ez), -f.dot(ey));
}

export class Esqueleto extends Mob {
  constructor(ctx, cfg, indice) {
    super(ctx, cfg, indice);
    this.alto = ALTO;
    this.giroBase = cfg.giro !== undefined ? (cfg.giro * Math.PI) / 180 : Math.atan2(-this.x, 9 - this.z);
    this.offsetArquero = -0.6; // gira el cuerpo al apuntar (hombro izquierdo al frente, como arquero)
    this._leerAcciones(cfg.acciones || []);
    this._construir();
    this._agendaCabeza();
    this.prepararRestos();
    this._particulasHuesos();
    this.lanzamientos = [];
  }

  // ---------------- Acciones ----------------

  _leerAcciones(acciones) {
    this.tMirar = Infinity;
    this.intervalos = [];
    let abierto = null;
    const disparos = [];
    for (const [accion, t] of [...acciones].sort((a, b) => a[1] - b[1])) {
      if (accion === 'mirar') this.tMirar = Math.min(this.tMirar, t);
      else if (accion === 'apuntar' && !abierto) {
        abierto = { a: t, b: Infinity };
        this.intervalos.push(abierto);
      } else if (accion === 'bajar' && abierto) {
        abierto.b = t;
        abierto = null;
      } else if (accion === 'disparar') disparos.push(t);
    }
    this.disparos = disparos.filter((tf) => this.intervalos.some((iv) => tf > iv.a + 0.9 && tf < iv.b));
  }

  wMirar(t) {
    return suave(this.tMirar, this.tMirar + 0.2, t);
  }

  wApuntar(t) {
    let w = 0;
    for (const iv of this.intervalos) w = Math.max(w, suave(iv.a, iv.a + 0.65, t) * (1 - suave(iv.b, iv.b + 0.55, t)));
    return w;
  }

  // Qué tan tensa está la cuerda (0..1)
  tension(t) {
    const iv = this.intervalos.find((iv) => t >= iv.a && t < iv.b + 0.4);
    if (!iv) return 0;
    let inicio = iv.a + 0.5;
    for (const tf of this.disparos) if (tf > iv.a && tf <= t) inicio = tf + 0.38;
    return easeInOut(tramo(t, inicio, inicio + 0.6)) * (1 - suave(iv.b, iv.b + 0.3, t));
  }

  ultimoDisparo(t) {
    let u = -Infinity;
    for (const tf of this.disparos) if (tf <= t) u = tf;
    return u;
  }

  // ---------------- Cuerpo ----------------

  _construir() {
    const r = this.rnd;
    const tinte = new THREE.Color().lerpColors(new THREE.Color('#ffffff'), new THREE.Color('#e6dcc4'), r());
    const colorOjos = new THREE.Color(this.cfg.colorOjos ?? '#d28cff');
    const matHueso = this.material(new THREE.MeshStandardMaterial({ map: TEX.hueso(), roughness: 0.82, color: tinte }));
    this.matCara = this.material(
      new THREE.MeshStandardMaterial({
        map: TEX.calavera(),
        emissiveMap: TEX.calaveraBrillo(),
        emissive: colorOjos,
        emissiveIntensity: 0,
        roughness: 0.82,
        color: tinte,
      }),
    );
    const matQuijada = this.material(new THREE.MeshStandardMaterial({ map: TEX.quijada(), roughness: 0.82, color: tinte }));
    const matArco = this.material(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
    this.matFlecha = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });

    const caja = (w, h, d, opciones = {}) =>
      cajaPx(w, h, d, { desfase: [r.entero(0, 15), r.entero(0, 15)], ...opciones });
    const malla = (geo, padre, x, y, z, mat = matHueso) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x * PX, y * PX, z * PX);
      return this.parte(m, padre);
    };
    const grupo = (padre, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x * PX, y * PX, z * PX);
      padre.add(g);
      return g;
    };

    this.cuerpo = grupo(this.raiz, 0, 0, 0);
    this.caderas = grupo(this.cuerpo, 0, 12, 0);
    malla(caja(6, 2, 3), this.caderas, 0, 1, 0); // pelvis

    const pierna = (lado) => {
      const cadera = grupo(this.caderas, 2 * lado, 0, 0);
      malla(caja(2, 6, 2, { ancla: [0, 1, 0] }), cadera, 0, 0, 0);
      const rodilla = grupo(cadera, 0, -6, 0);
      malla(caja(1.8, 5, 1.8, { ancla: [0, 1, 0] }), rodilla, 0, 0, 0);
      malla(caja(2, 1, 3), rodilla, 0, -5.5, 0.5); // pie
      return { cadera, rodilla };
    };
    this.piernaI = pierna(1);
    this.piernaD = pierna(-1);

    this.torso = grupo(this.caderas, 0, 2, 0);
    malla(caja(2, 11, 2), this.torso, 0, 5.5, -1); // columna
    for (const [y, sx] of [
      [9.5, 3.5], [7.5, 3.5], [5.5, 3], [3.5, 2.5],
    ]) {
      for (const lado of [1, -1]) {
        malla(caja(1, 1, 3), this.torso, lado * sx, y, 0);
        const L = sx - 1;
        malla(caja(L, 1, 1), this.torso, lado * (0.5 + L / 2), y, 1);
        const Lb = sx - 1.5;
        malla(caja(Lb, 1, 1), this.torso, lado * (1 + Lb / 2), y, -1);
      }
    }
    malla(caja(1, 7, 1), this.torso, 0, 6.5, 1); // esternón
    malla(caja(8, 1, 2), this.torso, 0, 11.5, -0.5); // clavícula
    malla(caja(2, 2, 2), this.torso, 0, 13, -0.5); // cuello

    this.cabeza = grupo(this.torso, 0, 14, 0);
    malla(caja(8, 6, 8, { caraFrontal: true }), this.cabeza, 0, 5, 0, [
      matHueso, matHueso, matHueso, matHueso, this.matCara, matHueso,
    ]);
    this.quijada = grupo(this.cabeza, 0, 2, -2.5);
    malla(caja(6, 2, 6, { caraFrontal: true }), this.quijada, 0, -1, 3, [
      matHueso, matHueso, matHueso, matHueso, matQuijada, matHueso,
    ]);

    const brazo = (lado) => {
      const hombro = grupo(this.torso, 5 * lado, 11, -0.5);
      malla(caja(2, 6, 2), hombro, 0, -2, 0);
      const codo = grupo(hombro, 0, -5, 0);
      malla(caja(1.8, 6, 1.8), codo, 0, -3, 0);
      const mano = grupo(codo, 0, -5.5, 0);
      return { hombro, codo, mano };
    };
    this.brazoI = brazo(1);
    this.brazoD = brazo(-1);

    // Arco en la mano izquierda
    this.arco = new THREE.Group();
    this.brazoI.mano.add(this.arco);
    this.parte(new THREE.Mesh(this._geometriaArco(), matArco), this.arco);

    // Cuerda (2 tramos) y flecha en la mano: viven en la escena (se calculan en el mundo)
    const matCuerda = new THREE.MeshStandardMaterial({ color: '#ddd8c8', roughness: 0.6 });
    const geoCuerda = new THREE.BoxGeometry(1, 1, 1);
    this.cuerdas = [new THREE.Mesh(geoCuerda, matCuerda), new THREE.Mesh(geoCuerda, matCuerda)];
    this.geoFlecha = this._geometriaFlecha();
    this.flechaMano = new THREE.Mesh(this.geoFlecha, this.matFlecha);
    this.flechaMano.castShadow = true;
    for (const o of [...this.cuerdas, this.flechaMano]) {
      o.visible = false;
      this.ctx.escena.add(o);
    }
    // Flechas que salen volando (una por disparo) con su estela brillante
    const matVuelo = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.6,
      emissive: this.colorMagia,
      emissiveIntensity: 0.15,
    });
    const geoEstela = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, -0.5); // de 0 a -1 (hacia atrás)
    const colEstela = [];
    const pe = geoEstela.attributes.position;
    for (let i = 0; i < pe.count; i++) {
      const k = 1 + pe.getZ(i); // 1 en la punta, 0 en la cola
      colEstela.push(this.colorMagia.r * 3 * k, this.colorMagia.g * 3 * k, this.colorMagia.b * 3 * k);
    }
    geoEstela.setAttribute('color', new THREE.Float32BufferAttribute(colEstela, 3));
    this.vuelos = this.disparos.map(() => {
      const flecha = new THREE.Mesh(this.geoFlecha, matVuelo);
      const estela = new THREE.Mesh(
        geoEstela,
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      flecha.visible = estela.visible = false;
      this.ctx.escena.add(flecha, estela);
      return { flecha, estela };
    });
  }

  _geometriaArco() {
    const vox = [];
    const curva = (y) => Math.round(3.2 * (1 - (y / 9) ** 2));
    for (let y = -9; y <= 9; y++) {
      const z = curva(y) - 3;
      const a = Math.abs(y);
      const c = a <= 1 ? '#5a3a22' : a === 9 ? '#4a3420' : y % 2 ? '#b07a3e' : '#c48a48';
      vox.push({ p: [0, y, z], c, t: a <= 1 ? [1.6, 1, 1.6] : [1.2, 1, 1.2] });
      if (y < 9) {
        const zn = curva(y + 1) - 3;
        if (zn !== z) vox.push({ p: [0, y + 0.5, (z + zn) / 2], c, t: [1.1, 1, 1.1] });
      }
    }
    return geometriaVoxeles(vox);
  }

  _geometriaFlecha() {
    const vox = [];
    for (let z = 0; z < 14; z++) vox.push({ p: [0, 0, z + 0.5], t: [0.55, 0.55, 1], c: z % 3 ? '#8b6b45' : '#76583a' });
    vox.push({ p: [0, 0, 14.6], t: [1.5, 1.5, 1.2], c: '#5d6066' });
    vox.push({ p: [0, 0, 15.6], t: [0.8, 0.8, 1], c: '#80848c' });
    for (const [dx, dy] of [
      [0.75, 0], [-0.75, 0], [0, 0.75], [0, -0.75],
    ])
      vox.push({ p: [dx, dy, 1.6], t: [dx ? 1 : 0.3, dy ? 1 : 0.3, 2.6], c: '#ece8de' });
    return geometriaVoxeles(vox);
  }

  // Movimientos nerviosos de la cabeza (calculados de antemano con semilla).
  _agendaCabeza() {
    const r = this.rnd;
    this.agenda = [{ t: -1, yaw: 0, pitch: 0, roll: 0 }];
    this.castaneteos = [];
    let t = this.aparece + 1.25;
    const limite = Math.min(this.desaparece, this.tMirar);
    let n = 0;
    while (t < limite - 0.25) {
      this.agenda.push({ t, yaw: r.rango(-0.8, 0.8), pitch: r.rango(-0.28, 0.18), roll: r.rango(-0.2, 0.2) });
      if (n % 2 === 1 && r() < 0.8) this.castaneteos.push(t);
      t += r.rango(0.45, 0.95);
      n++;
    }
    if (this.tMirar < this.desaparece) this.castaneteos.push(this.tMirar);
  }

  _cabezaEn(t) {
    let i = 0;
    while (i < this.agenda.length - 1 && this.agenda[i + 1].t <= t) i++;
    const k = this.agenda[i];
    const p = this.agenda[Math.max(0, i - 1)];
    const u = easeOut(tramo(t, k.t, k.t + 0.13));
    return { yaw: lerp(p.yaw, k.yaw, u), pitch: lerp(p.pitch, k.pitch, u), roll: lerp(p.roll, k.roll, u) };
  }

  _particulasHuesos() {
    const P = this.ctx.particulas;
    const r = this.rnd;
    const tr = this.tRotura;
    for (let k = 0; k < 55; k++) {
      const a = r() * TAU;
      const rr = Math.sqrt(r()) * 0.32 * this.escala;
      const sp = r.rango(0.6, 2.2);
      P.agregar('solido', {
        t0: tr + r.rango(-0.02, 0.12),
        vida: r.rango(0.8, 1.3),
        pos: [this.x + Math.cos(a) * rr, r.rango(0.15, ALTO * this.escala), this.z + Math.sin(a) * rr],
        vel: [Math.cos(a) * sp, r.rango(0.8, 3.2), Math.sin(a) * sp],
        acel: [0, -11, 0],
        tam: [r.rango(0.05, 0.1), 0.03],
        color: rgb(r.elegir(HUESOS)),
        giro: [r.rango(-10, 10), r.rango(-10, 10), r.rango(-10, 10)],
        rot0: [r() * 3, r() * 3, r() * 3],
      });
    }
  }

  // Punto al que apunta: a un lado de la cámara (cruzado), para que el arco se vea en ángulo
  // y la flecha pase zumbando junto a la cámara.
  blanco(t, out = new THREE.Vector3()) {
    const c = this.ctx.camaraEn(t);
    const adelante = _v1.copy(c.objetivo).sub(c.pos).normalize();
    const derecha = _v2.crossVectors(adelante, _Y).normalize();
    const lado = this.x === 0 ? 1 : -Math.sign(this.x);
    this.ladoTiro = lado;
    return out
      .copy(c.pos)
      .addScaledVector(derecha, lado * (1.5 + 0.6 * ((this.indice * 0.37) % 1)))
      .addScaledVector(_Y, 0.25 + 0.3 * ((this.indice * 0.61) % 1));
  }

  // ---------------- Pose en el tiempo t ----------------

  posar(t) {
    const s = this.aparece;
    const d = this.desaparece;
    const cam = this.ctx.camaraEn(t).pos;
    const wA = this.wApuntar(t);
    const wM = this.wMirar(t);
    const tension = this.tension(t);
    const tf = this.ultimoDisparo(t);
    const desdeDisparo = t - tf;
    const resp = Math.sin(t * 2.6 + this.indice * 1.7);

    // --- salir de la tierra ---
    const uSube = tramo(t, s, s + 0.9);
    const salto = Math.sin(Math.PI * tramo(t, s + 0.62, s + 0.95)) * 0.16;
    const golpe = 0.07 * Math.sin(Math.PI * tramo(t, d, d + 0.12));
    const y = -ALTO * this.escala * 1.08 * (1 - easeOut(uSube)) + salto + golpe;
    const wArriba = 1 - suave(s + 0.45, s + 1.25, t); // brazos arriba
    const sacude = t >= s ? 1 - suave(s + 0.55, s + 1.0, t) : 1;
    const agacha = pulso(t, s + 0.9, s + 0.97, s + 1.0, s + 1.35); // aterrizaje

    // --- giro del cuerpo hacia la cámara (y hacia el blanco al apuntar) ---
    const yawCam = Math.atan2(cam.x - this.x, cam.z - this.z);
    const apunta = this.blanco(t, new THREE.Vector3());
    const yawTiro = Math.atan2(apunta.x - this.x, apunta.z - this.z);
    let yaw = this.giroBase;
    yaw += difAngulo(yaw, yawCam) * wM * 0.35;
    yaw += difAngulo(yaw, yawTiro) * wA;
    yaw += this.offsetArquero * wA;
    this.raiz.position.set(this.x, y, this.z);
    this.raiz.rotation.set(0, yaw, 0);

    const temblorGolpe = pulso(t, d, d + 0.02, d + 0.1, d + 0.12);
    this.cuerpo.rotation.set(
      0.05 * Math.sin(t * 41) * sacude + 0.06 * Math.sin(t * 87) * temblorGolpe,
      0,
      0.06 * Math.sin(t * 53) * sacude + 0.08 * Math.sin(t * 79) * temblorGolpe,
    );

    // --- caderas y piernas ---
    this.caderas.position.y = (12 + 0.22 * resp - 1.6 * agacha - 0.5 * wA) * PX;
    const patea = Math.sin(t * 13) * 0.35 * sacude;
    this.piernaI.cadera.rotation.set(-0.03 * resp - 0.3 * wA - 0.4 * agacha + patea, 0, 0.05);
    this.piernaI.rodilla.rotation.set(0.06 * resp + 0.22 * wA + 0.8 * agacha, 0, 0);
    this.piernaD.cadera.rotation.set(-0.03 * resp + 0.22 * wA - 0.4 * agacha - patea, 0, -0.05);
    this.piernaD.rodilla.rotation.set(0.06 * resp + 0.14 * wA + 0.8 * agacha, 0, 0);

    // --- torso ---
    const distH = Math.hypot(cam.x - this.x, cam.z - this.z);
    const pitchCam = Math.atan2(apunta.y - 1.65 * this.escala, Math.hypot(apunta.x - this.x, apunta.z - this.z));
    const retroceso = desdeDisparo >= 0 ? -0.09 * Math.exp(-desdeDisparo * 9) : 0;
    const torsoX = 0.05 + 0.025 * resp - 0.3 * wArriba + 0.25 * agacha - pitchCam * wA * 0.85 + retroceso * wA;
    this.torso.rotation.set(torsoX, 0, 0);

    // --- cabeza ---
    const cab = this._cabezaEn(t);
    const wVer = Math.max(wM, wA);
    const yawLocal = clamp(difAngulo(yaw, lerp(yawCam, yawCam + difAngulo(yawCam, yawTiro), wA)), -1.25, 1.25);
    const pitchOjos = Math.atan2(cam.y - 1.95 * this.escala, distH);
    this.cabeza.rotation.set(
      lerp(cab.pitch, -pitchOjos - torsoX, wVer) - 0.55 * wArriba + 0.15 * agacha,
      lerp(cab.yaw, yawLocal, wVer),
      lerp(cab.roll, 0.06 * Math.sin(t * 1.3), wVer),
    );

    // --- quijada ---
    let abrir = 0.05 + 0.03 * resp;
    abrir += 0.55 * pulso(t, s + 0.55, s + 0.7, s + 1.1, s + 1.4) * (0.75 + 0.25 * Math.sin(t * 40));
    for (const tc of this.castaneteos) if (t > tc && t < tc + 0.32) abrir += 0.32 * Math.abs(Math.sin((t - tc) * 38));
    abrir += 0.5 * temblorGolpe;
    this.quijada.rotation.set(abrir, 0, 0);

    // --- ojos ---
    let ojos = 0;
    if (t >= s + 0.74) {
      ojos = tramo(t, s + 0.74, s + 0.8) * (2.4 + 6 * pulso(t, s + 0.74, s + 0.8, s + 0.85, s + 1.35));
      ojos *= 0.9 + 0.1 * ruido(t * 9, this.indice);
      ojos += 3 * pulso(t, this.tMirar, this.tMirar + 0.04, this.tMirar + 0.15, this.tMirar + 0.7);
      ojos += 0.9 * wA;
      ojos += 7 * pulso(t, d, d + 0.04, d + 0.1, this.tRotura + 0.1);
    }
    this.matCara.emissiveIntensity = ojos * (this.cfg.lider ? 1.25 : 1);

    // --- brazos ---
    // 1) pose de descanso (y brazos arriba al salir)
    const brazoQ = (x, y, z, out) => out.setFromEuler(_e.set(x, y, z));
    const qI = brazoQ(-0.12 + 0.04 * resp, 0, 0.07, new THREE.Quaternion());
    const qD = brazoQ(-0.08 - 0.04 * resp, 0, -0.07, new THREE.Quaternion());
    let codoI = -0.28;
    let codoD = -0.2;
    if (wArriba > 0) {
      const tiembla = 0.15 * Math.sin(t * 13);
      qI.slerp(brazoQ(-2.75 + tiembla, 0, 0.3, _q1), wArriba);
      qD.slerp(brazoQ(-2.75 - tiembla, 0, -0.3, _q1), wArriba);
      codoI = lerp(codoI, -0.55, wArriba);
      codoD = lerp(codoD, -0.55, wArriba);
    }

    // 2) pose de apuntar (cinemática inversa: mano izquierda al arco, derecha a la cuerda)
    const beta = -this.offsetArquero;
    const aDir = (this._aDir ??= new THREE.Vector3()).set(Math.sin(beta), 0, Math.cos(beta));
    let qArcoLocal = null;
    if (wA > 0) {
      // la mano de la cuerda llega frente a la barbilla; el arco queda 6.7 px más adelante
      const agarre = _v1.copy(ANCLA_CUERDA).addScaledVector(aDir, 6.7 * PX);
      const liberacion = desdeDisparo >= 0 ? 1.15 * Math.exp(-desdeDisparo * 5.5) : 0;
      const atras = (3.3 + 3.4 * Math.max(tension, liberacion)) * PX;
      const manoD = _v2.copy(agarre).addScaledVector(aDir, -atras);
      const qIk = new THREE.Quaternion();
      const cI = ik(HOMBRO_I, agarre, LARGO_BRAZO, LARGO_ANTEBRAZO, _v3.set(0.6, -0.8, -0.2), qIk);
      qI.slerp(qIk, wA);
      codoI = lerp(codoI, cI, wA);
      const cD = ik(HOMBRO_D, manoD, LARGO_BRAZO, LARGO_ANTEBRAZO, _v3.set(-1, 0.35, -0.5), qIk);
      qD.slerp(qIk, wA);
      codoD = lerp(codoD, cD, wA);
      // arco derecho, mirando hacia donde apunta
      const ex = new THREE.Vector3().crossVectors(_Y, aDir).normalize();
      _m.makeBasis(ex, _Y, aDir);
      const qArcoTorso = new THREE.Quaternion().setFromRotationMatrix(_m);
      const qMano = qI.clone().multiply(_q2.setFromAxisAngle(new THREE.Vector3(1, 0, 0), codoI));
      qArcoLocal = qMano.invert().multiply(qArcoTorso);
    }
    this.brazoI.hombro.quaternion.copy(qI);
    this.brazoI.codo.rotation.set(codoI, 0, 0);
    this.brazoD.hombro.quaternion.copy(qD);
    this.brazoD.codo.rotation.set(codoD, 0, 0);
    if (qArcoLocal) this.arco.quaternion.identity().slerp(qArcoLocal, wA);
    else this.arco.quaternion.identity();

    // valores que usa la cuerda
    this._tension = tension * wA;
    this._vibra = desdeDisparo >= 0 ? Math.sin(desdeDisparo * TAU * 24) * Math.exp(-desdeDisparo * 14) * 1.3 * PX : 0;
  }

  // Punto medio de la cuerda (donde va la flecha), en el mundo.
  _puntoCuerda(out) {
    const a = this.arco.localToWorld(_v1.copy(PUNTA_ARRIBA));
    const b = this.arco.localToWorld(_v2.copy(PUNTA_ABAJO));
    out.addVectors(a, b).multiplyScalar(0.5);
    const k = suave(0, 0.12, this._tension);
    if (k > 0) out.lerp(this.brazoD.mano.getWorldPosition(_v3), k);
    if (this._vibra) {
      const dir = _v3.copy(this._aDir).transformDirection(this.torso.matrixWorld);
      out.addScaledVector(dir, this._vibra * this.escala);
    }
    return out;
  }

  _capturarDisparo(i) {
    const tf = this.disparos[i];
    this.posar(tf - 1 / 240);
    this.raiz.updateMatrixWorld(true);
    const p0 = this._puntoCuerda(new THREE.Vector3());
    const blanco = this.blanco(tf + 0.25, new THREE.Vector3());
    const dir = blanco.clone().sub(p0).normalize();
    const vel = 28;
    const cam = this.ctx.camaraEn(tf + 0.25).pos;
    const tc = tf + cam.clone().sub(p0).dot(dir) / vel;
    this.lanzamientos[i] = { p0, dir, vel, tc, lado: this.ladoTiro };
  }

  actualizar(t) {
    for (let i = 0; i < this.disparos.length; i++) if (t >= this.disparos[i] && !this.lanzamientos[i]) this._capturarDisparo(i);
    super.actualizar(t);

    const vivo = t >= this.aparece - 0.05 && t < this.tRotura;
    // cuerda
    if (vivo) {
      const a = this.arco.localToWorld(new THREE.Vector3().copy(PUNTA_ARRIBA));
      const b = this.arco.localToWorld(new THREE.Vector3().copy(PUNTA_ABAJO));
      const centro = this._puntoCuerda(new THREE.Vector3());
      this._tramo(this.cuerdas[0], a, centro);
      this._tramo(this.cuerdas[1], centro, b);
      // flecha cargada
      const verFlecha = this._tension > 0.04;
      this.flechaMano.visible = verFlecha;
      if (verFlecha) {
        const agarre = this.arco.getWorldPosition(new THREE.Vector3());
        const dir = agarre.sub(centro).normalize();
        this.flechaMano.position.copy(centro);
        this.flechaMano.quaternion.setFromUnitVectors(_Z, dir);
        this.flechaMano.scale.setScalar(this.escala);
      }
    } else {
      for (const c of this.cuerdas) c.visible = false;
      this.flechaMano.visible = false;
    }

    // flechas volando
    this.disparos.forEach((tf, i) => {
      const { flecha, estela } = this.vuelos[i];
      const L = this.lanzamientos[i];
      const tau = t - tf;
      const ver = L && tau >= 0 && tau < 1.0;
      flecha.visible = estela.visible = !!ver;
      if (!ver) return;
      const recorrido = L.vel * tau;
      flecha.position.copy(L.p0).addScaledVector(L.dir, recorrido);
      flecha.quaternion.setFromUnitVectors(_Z, L.dir);
      flecha.scale.setScalar(this.escala);
      const largo = Math.min(recorrido, 1.3);
      estela.position.copy(flecha.position);
      estela.quaternion.copy(flecha.quaternion);
      estela.scale.set(0.022, 0.022, Math.max(largo, 0.001));
    });
  }

  _tramo(malla, a, b) {
    const largo = a.distanceTo(b);
    malla.visible = largo > 1e-4;
    malla.position.addVectors(a, b).multiplyScalar(0.5);
    malla.quaternion.setFromUnitVectors(_Y, _v1.subVectors(b, a).normalize());
    malla.scale.set(0.4 * PX * this.escala, largo, 0.4 * PX * this.escala);
  }

  // ---------------- Sonidos ----------------

  eventosAudio() {
    const s = this.aparece;
    const d = this.desaparece;
    const p = [this.x, 1.0, this.z];
    const cab = [this.x, 2.0 * this.escala, this.z];
    const ev = [
      { t: s, tipo: 'emerger', pos: p, indice: this.indice },
      { t: s + 0.75, tipo: 'ojos', pos: cab, indice: this.indice },
      { t: s + 0.93, tipo: 'aterrizar', pos: [this.x, 0.2, this.z] },
    ];
    for (const tc of this.castaneteos) ev.push({ t: tc, tipo: 'cascabel', pos: cab });
    for (const iv of this.intervalos) {
      ev.push({ t: iv.a, tipo: 'levantar', pos: p });
      if (iv.a + 0.5 < d) ev.push({ t: iv.a + 0.5, tipo: 'tensar', pos: p });
    }
    this.disparos.forEach((tf, i) => {
      if (!this.lanzamientos[i]) this._capturarDisparo(i);
      const L = this.lanzamientos[i];
      ev.push({ t: tf, tipo: 'disparo', pos: p });
      ev.push({ t: L.tc, tipo: 'flecha', pos: p, lado: L.lado });
      const iv = this.intervalos.find((iv) => tf > iv.a && tf < iv.b);
      if (iv && tf + 0.38 < Math.min(iv.b, d)) ev.push({ t: tf + 0.38, tipo: 'tensar', pos: p });
    });
    ev.push({ t: d, tipo: 'golpe', pos: cab });
    ev.push({ t: this.tRotura, tipo: 'derrumbe', pos: p });
    return ev;
  }
}
