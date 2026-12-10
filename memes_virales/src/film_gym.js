// Película 'gym': "Nadie: / Yo después de mi primer día en el gym" (Metamorphosis – INTERWORLD).
import * as G from './shots_gym.js';
const T = G.T;
export const GYM_SHOTS = [
  ['G01', 0, T.a1, G.G01],          // día 1: flaquito con la pesita rosa de 1 kg
  ['G02', T.a1, T.a2, G.G02],       // no puede; el compa se burla
  ['G03', T.a2, T.a3, G.G03],       // frente al espejo saca su "bíceps"
  ['G04', T.a3, T.drop, G.G04],     // se mira fijo: los ojos se encienden
  ['G05', T.drop, T.h1, G.G05],     // DROP: metamorfosis
  ['G06', T.h1, T.h2, G.G06],       // doble bíceps, el espejo revienta
  ['G07', T.h2, T.h3, G.G07],       // barra gigante, el piso se raja
  ['G08', T.h3, T.h4, G.G08],       // la mirada
  ['G09', T.h4, T.h5, G.G09],       // los compas le hacen reverencia
  ['G10', T.h5, T.h6, G.G10],       // caminata sigma en cámara lenta
  ['G11', T.h6, T.h7, G.G11],       // así se siente: guerrero dorado sobre las nubes
  ['G12', T.h7, T.brk, G.G12],      // guiño "ting"; la música se corta
  ['G13', T.brk, T.b1, G.G13],      // DÍA 2: el despertador
  ['G14', T.b1, T.b2, G.G14],       // gelatina, se cae de la cama
  ['G15', T.b2, T.b3, G.G15],       // llorando en el piso
  ['G16', T.b3, T.end + 0.1, G.G16],// DÍA 3: ... YA NO FUI
];
export const GYM_END = T.end;
