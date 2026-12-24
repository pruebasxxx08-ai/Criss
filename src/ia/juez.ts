// Estación 2: compara a los dos luchadores por escala de poder. Trabaja solo con texto.
import type { Ajustes, Poder } from '../nucleo/tipos';
import { validarPoder } from '../nucleo/validar';
import { type Pedido, pedirDatos } from './claude';

export interface Duelo { a: string; b: string; propioA: string; propioB: string; ajustes: Ajustes }
const quien = (l: 'A' | 'B', n: string, propio: string): string => `Luchador ${l}: «${n || 'sin nombre'}»${propio ? `\n  Es un personaje de la persona que usa la app. Lo describe así: «${propio}»` : ''}`;

export const promptJuez = (d: Duelo): string => `Eres el juez de una app que crea peleas de anime. Comparas a dos luchadores por su escala de poder y decides quién gana.

${quien('A', d.a, d.propioA)}
${quien('B', d.b, d.propioB)}
${d.ajustes.resultado === 'auto' ? 'Decide tú quién gana según el poder de cada uno.' : `La persona quiere que gane ${d.ajustes.resultado}. Respétalo y explica qué tiene que pasar para que sea creíble. No infles sus números: si es más débil, que se note que gana por otra vía.`}
${d.ajustes.extra ? `Petición de la persona: «${d.ajustes.extra}»` : ''}

Cómo juzgar
- Si el nombre es de un personaje conocido, usa lo que se sabe de él: sus hazañas más claras, su velocidad, su aguante y sus límites. Elige una versión concreta y dila en la primera hazaña.
- Si lo inventó la persona, dedúcelo de su descripción. Si no hay descripción, dale un nivel cercano al del rival.
- "rango" va de 0 a 100 en toda la escala: 8 calle, 18 edificio, 30 barrio, 42 ciudad, 52 país, 62 continente, 72 planeta, 82 estrella, 90 galaxia, 97 universo.
- "ejes" también va de 0 a 100, comparando a uno con el otro en esta pelea.
- No te inventes hazañas. Si dudas de una, cuéntala de forma más general.
- "veredicto": dos o tres frases claras sobre por qué gana quien gana.
- "clave": el plan de combate con el que se decide, contado en general (desgaste, velocidad contra fuerza, una trampa, un sacrificio). Sin nombres propios, sin técnicas conocidas y sin escenas de ninguna serie.
- "arquetipo": el tipo de combatiente en una frase, sin nombre, sin aspecto físico y sin técnicas con nombre. Ejemplo: "peleador cuerpo a cuerpo que se crece cuando lo hieren".
- "condiciones": de dos a cuatro cosas que cambiarían el resultado.
- Escribe en español sencillo, con frases cortas.

Devuelve solo este JSON:
{"a":{"nivel":"planeta","rango":72,"ejes":{"fuerza":0,"velocidad":0,"resistencia":0,"tecnica":0,"energia":0,"estrategia":0},"hazanas":["","",""],"debilidad":"","arquetipo":""},"b":{igual que a},"ganador":"A o B","prob":50 a 99,"veredicto":"","clave":"","condiciones":["",""]}`;

export async function juzgar(d: Duelo, o: Pedido): Promise<Poder> {
  const { datos, fuentes } = await pedirDatos(promptJuez(d), validarPoder, o);
  if (d.ajustes.resultado !== 'auto') datos.ganador = d.ajustes.resultado;
  if (fuentes.length) datos.fuentes = fuentes;
  return datos;
}
