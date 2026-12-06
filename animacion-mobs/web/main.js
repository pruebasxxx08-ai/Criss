// Arma la escena completa y la actualiza para cualquier segundo t.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { crearMotor } from './motor/escena.js';
import { camaraEn } from './motor/camara.js';
import { SistemaParticulas } from './motor/particulas.js';
import { crearBosque } from './mundo/bosque.js';
import { Ritual } from './efectos/ritual.js';
import { Portal } from './efectos/portal.js';
import { MOBS } from './mobs/index.js';
import { renderizarAudio, aWav } from './audio/sonido.js';
import { clamp, suave } from './motor/util.js';

const modoRender = new URLSearchParams(location.search).has('render');

const motor = crearMotor(CONFIG);
const ctx = {
  escena: motor.escena,
  config: CONFIG,
  particulas: new SistemaParticulas(motor.escena),
  camaraEn: (t) => camaraEn(t, CONFIG.camara),
};

const bosque = crearBosque(ctx);
const finRitual = Math.max(...CONFIG.mobs.map((m) => m.desaparece)) + 0.3;
const ritual = new Ritual(ctx, { ...CONFIG.ritual, fin: finRitual, color: CONFIG.colorMagia });

const mobs = [];
const portales = [];
CONFIG.mobs.forEach((cfg, i) => {
  const Clase = MOBS[cfg.tipo];
  if (!Clase) {
    console.warn('Mob desconocido:', cfg.tipo);
    return;
  }
  const mob = new Clase(ctx, cfg, i);
  mobs.push(mob);
  portales.push(
    new Portal(ctx, {
      pos: cfg.pos,
      aparece: cfg.aparece,
      desaparece: cfg.desaparece,
      color: CONFIG.colorMagia,
      alto: mob.alto * mob.escala,
      radio: 0.95 * mob.escala,
      indice: i,
    }),
  );
});

export function actualizar(t) {
  const c = ctx.camaraEn(t);
  motor.camara.position.copy(c.pos);
  motor.camara.lookAt(c.objetivo);
  motor.camara.updateMatrixWorld();
  motor.seguirCamara();
  bosque.actualizar(t);
  ritual.actualizar(t);
  for (const p of portales) p.actualizar(t);
  for (const m of mobs) m.actualizar(t);
  ctx.particulas.actualizar(t);
  const f = CONFIG.fundido;
  const fundido = suave(0, f.entrada, t) * (1 - suave(CONFIG.duracion - f.salida, CONFIG.duracion, t));
  motor.post(t, fundido);
}

// Lista de sonidos con su paneo (izquierda/derecha según dónde está en la pantalla).
export function eventosAudio() {
  const lista = [
    ...ritual.eventosAudio(),
    ...portales.flatMap((p) => p.eventosAudio()),
    ...mobs.flatMap((m) => m.eventosAudio()),
  ];
  const cam = new THREE.PerspectiveCamera(CONFIG.camara.fov, CONFIG.ancho / CONFIG.alto, 0.05, 900);
  const v = new THREE.Vector3();
  return lista
    .filter((e) => e.t >= 0 && e.t < CONFIG.duracion)
    .map((e) => {
      const c = ctx.camaraEn(e.t);
      cam.position.copy(c.pos);
      cam.lookAt(c.objetivo);
      cam.updateMatrixWorld();
      v.set(...e.pos).applyMatrix4(cam.matrixWorldInverse);
      const dist = Math.max(1, v.length());
      return {
        ...e,
        pan: clamp((v.x / (Math.abs(v.z) + 2)) * 1.6, -0.85, 0.85),
        vol: clamp(9 / dist, 0.55, 1.35),
      };
    })
    .sort((a, b) => a.t - b.t);
}

function aBase64(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// ---- Funciones que usa render.mjs ----
window.CONFIG_RENDER = { duracion: CONFIG.duracion, fps: CONFIG.fps, ancho: CONFIG.ancho, alto: CONFIG.alto };
window.renderFrame = (i, formato = 'image/png') => {
  actualizar(i / CONFIG.fps);
  motor.render();
  return motor.canvas.toDataURL(formato);
};
window.renderAudio = async () => {
  const buffer = await renderizarAudio(eventosAudio(), CONFIG);
  const { wav, pico } = aWav(buffer);
  return { base64: aBase64(wav), pico };
};
window.eventosAudio = eventosAudio;

// ---- Vista previa en el navegador ----
if (!modoRender) {
  const contenedor = document.getElementById('pantalla');
  contenedor.appendChild(motor.canvas);
  const barra = document.getElementById('tiempo');
  const etiqueta = document.getElementById('etiqueta');
  const btnPlay = document.getElementById('play');
  const btnSonido = document.getElementById('sonido');
  barra.max = CONFIG.duracion;
  let inicio = performance.now();
  let pausado = false;
  let tActual = 0;
  let fuente = null;
  let audioCtx = null;
  let bufferAudio = null;

  const detenerSonido = () => {
    if (fuente) fuente.stop();
    fuente = null;
  };
  btnPlay.onclick = () => {
    pausado = !pausado;
    btnPlay.textContent = pausado ? '▶' : '❚❚';
    if (pausado) detenerSonido();
    else inicio = performance.now() - tActual * 1000;
  };
  barra.oninput = () => {
    tActual = Number(barra.value);
    inicio = performance.now() - tActual * 1000;
    detenerSonido();
  };
  btnSonido.onclick = async () => {
    btnSonido.textContent = 'Generando sonido…';
    audioCtx ??= new AudioContext();
    bufferAudio ??= await renderizarAudio(eventosAudio(), CONFIG);
    detenerSonido();
    fuente = audioCtx.createBufferSource();
    fuente.buffer = bufferAudio;
    fuente.connect(audioCtx.destination);
    fuente.start();
    pausado = false;
    btnPlay.textContent = '❚❚';
    inicio = performance.now();
    btnSonido.textContent = '🔊 Desde el inicio con sonido';
  };

  const bucle = () => {
    if (!pausado) {
      tActual = ((performance.now() - inicio) / 1000) % CONFIG.duracion;
      barra.value = tActual;
    }
    etiqueta.textContent = tActual.toFixed(2) + ' s';
    actualizar(tActual);
    motor.render();
    requestAnimationFrame(bucle);
  };
  bucle();
} else {
  document.getElementById('controles')?.remove();
  document.getElementById('pantalla').appendChild(motor.canvas);
}

window.listo = true;
