// Lista de mobs disponibles (el nombre de la izquierda es el "tipo" que usas en config.js).
//
// Para agregar uno nuevo:
//   1) copia web/mobs/plantilla.js como web/mobs/zombie.js (o el que quieras)
//      y cambia el nombre de la clase, el cuerpo y el movimiento
//   2) impórtalo aquí y agrégalo a MOBS
//   3) úsalo en config.js con  tipo: 'zombie'
import { Esqueleto } from './esqueleto.js';
import { MobPlantilla } from './plantilla.js';

export const MOBS = {
  esqueleto: Esqueleto,
  plantilla: MobPlantilla, // ejemplo sencillo para copiar
};
