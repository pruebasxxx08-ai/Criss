// Película 'navidad': "Nadie: / Yo cuando suena el timbre del último día de clases antes de vacaciones"
// (All I Want for Christmas Is You). Tiempos del video en segundos; canción original = video + 32.80.
import * as NA from './shots_nav_a.js';
import * as NB from './shots_nav_b.js';

export const NAVIDAD_SHOTS = [
  ['N01', 0.00, 2.40, NA.S01],    // salón aburrido
  ['N02', 2.40, 6.20, NA.S02],    // pide su deseo (por la ventana)
  ['N03', 6.20, 9.00, NA.S03],    // el reloj eterno
  ['N04', 9.00, 10.70, NA.S04],   // todos voltean al reloj
  ['N05', 10.70, 12.22, NA.S05],  // sudando con la mochila puesta
  ['N06', 12.22, 12.92, NA.S06],  // 59... 60
  ['N07', 12.92, 14.10, NA.S07],  // ¡RIIIING!
  ['N08', 14.10, 16.20, NA.S08],  // tiempo bala, brillando
  ['N09', 16.20, 17.21, NA.S09],  // silencio: en sus marcas
  ['N10', 17.21, 19.21, NB.S10],  // la puerta explota, corre por el pasillo
  ['N11', 19.21, 21.22, NB.S11],  // avienta la mochila, se abren las puertas
  ['N12', 21.22, 23.09, NB.S12],  // salto en cámara lenta al atardecer
  ['N13', 23.09, 24.58, NB.S13],  // aterriza en la nieve, gorro de Santa
  ['N14', 24.58, 27.80, NB.S14],  // baila en la plaza
  ['N15', 27.80, 30.50, NB.S15],  // se desliza en el hielo
  ['N16', 30.50, 31.58, NB.S16],  // esquiva bolas de nieve
  ['N17', 31.58, 34.30, NB.S17],  // le dice que no a los regalos de Santa
  ['N18', 34.30, 37.30, NB.S18],  // se enciende el árbol, fuegos artificiales
];
export const NAVIDAD_END = 37.25;
