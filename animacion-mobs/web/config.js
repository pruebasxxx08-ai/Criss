// =====================================================================
//   CONFIGURACIÓN DE LA ANIMACIÓN  —  aquí cambias casi todo
// =====================================================================
//  - duracion: cuántos segundos dura el video
//  - mobs: la lista de mobs, cuándo aparecen, qué hacen y cuándo desaparecen
//  - camara: cómo se mueve (cuadros clave [segundo, valor])
//
//  Para hacer el video más largo: sube "duracion", mueve los "desaparece"
//  y agrega cuadros clave a la cámara. Para meter otro mob, agrégalo a "mobs"
//  (y si es un tipo nuevo, créalo en web/mobs/ — ver README).
// =====================================================================

export const CONFIG = {
  duracion: 10, // segundos
  fps: 60,
  ancho: 1920,
  alto: 1080,
  msaa: 4, // suavizado de bordes
  exposicion: 1.1,
  fundido: { entrada: 0.5, salida: 0.4 }, // fundido a negro al inicio y al final

  colorMagia: '#a855f7', // morado de la magia (runas, rayos, ojos)
  brillo: { fuerza: 0.7, radio: 0.5, umbral: 0.95 }, // resplandor (bloom)

  cielo: {
    horizonte: '#14243f',
    cenit: '#03060f',
    niebla: 0.032,
    colorLuna: '#a9bcff',
    intensidadLuna: 1.6,
    lunaLuz: [200, 42], // de dónde viene la luz de la luna [ángulo, elevación]
    lunaVisible: [203, 12], // dónde se ve la luna en el cielo
    tamLuna: 5, // grados
    brilloLuna: 1.8,
    luzCielo: '#3a5488',
    luzSuelo: '#1c2616',
    intensidadAmbiente: 0.6,
    relleno: { dir: [12, 24], color: '#a7b8ff', intensidad: 0.8 }, // luz suave de frente (para ver bien los huesos)
  },

  mundo: {
    semilla: 7, // cambia este número para otro bosque
    tamano: 34,
    claro: 9.5, // radio del claro sin árboles
    radioRitual: 6.2,
    ventanaLuna: 203, // hueco entre los árboles para ver la luna
    luciernagas: 46,
    colorNeblina: '#8ea4cf',
  },

  camara: {
    fov: 38,
    centro: [0, 1.3, 0.1],
    giro: [
      [0, -38],
      [10, 34],
    ], // grados alrededor de los mobs
    radio: [
      [0, 10.6],
      [3, 8.9],
      [6.5, 8.1],
      [10, 9.3],
    ],
    altura: [
      [0, 2.9],
      [3, 2.25],
      [6.5, 2.05],
      [10, 2.55],
    ],
    mirarAltura: [
      [0, 1.15],
      [3, 1.3],
      [5.5, 1.5],
      [10, 1.5],
    ],
    temblor: 0.02,
  },

  // Gran círculo de invocación (se apaga solo después del último mob)
  ritual: { inicio: 0.25, duracionDibujo: 0.8, radio: 6.2, centro: [0, 0] },

  // ---------------- MOBS ----------------
  // pos: [x, z] en bloques · aparece / desaparece: segundos
  // acciones del esqueleto: 'mirar', 'apuntar', 'disparar', 'bajar'
  mobs: [
    {
      tipo: 'esqueleto',
      pos: [0, 1.6],
      aparece: 0.6,
      desaparece: 8.85,
      escala: 1.15,
      lider: true,
      acciones: [
        ['mirar', 3.4],
        ['apuntar', 4.3],
        ['disparar', 6.85],
      ],
    },
    {
      tipo: 'esqueleto',
      pos: [-2.6, 0.4],
      aparece: 0.95,
      desaparece: 8.45,
      acciones: [
        ['mirar', 3.48],
        ['apuntar', 4.45],
        ['disparar', 6.55],
      ],
    },
    {
      tipo: 'esqueleto',
      pos: [2.6, 0.4],
      aparece: 1.25,
      desaparece: 8.65,
      acciones: [
        ['mirar', 3.52],
        ['apuntar', 4.4],
        ['disparar', 6.65],
      ],
    },
    {
      tipo: 'esqueleto',
      pos: [-4.9, -1.3],
      aparece: 1.55,
      desaparece: 8.0,
      acciones: [
        ['mirar', 3.6],
        ['apuntar', 4.6],
        ['disparar', 6.75],
      ],
    },
    {
      tipo: 'esqueleto',
      pos: [4.9, -1.3],
      aparece: 1.85,
      desaparece: 8.22,
      acciones: [
        ['mirar', 3.62],
        ['apuntar', 4.55],
        ['disparar', 6.95],
      ],
    },
  ],
};
