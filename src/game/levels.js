/* Niveles incluidos en el juego.
   Coordenadas: x hacia la derecha, y hacia abajo. "dir" en grados: 0 = arriba, 90 = derecha.
   Un coche mide 40 de ancho y 80 de largo. */
import { rect } from './geometry.js';
import { normalizeLevel } from './level.js';

const bays = [20, 80, 140, 200, 260, 320, 380].map((x) => [x, 16, x, 120]);
const bayCars = (free) =>
  [0, 1, 2, 3, 4, 5]
    .filter((i) => i !== free)
    .map((i) => ({ x: 50 + i * 60, y: 68, dir: i % 2 ? 0 : 180 }));

export const LEVELS = [
  {
    nombre: 'Espiga invertida',
    tiempos: { oro: 16, plata: 24, bronce: 36 },
    penalizacion: 5,
    choque: 3,
    limites: rect(110, 16, 274, 608),
    paredes: [],
    coches: [150, 229, 387, 466].map((y) => ({ x: 326, y, dir: 315 })),
    conos: [
      [130, 190],
      [130, 430],
      [262, 560],
    ],
    inicio: { x: 215, y: 550, dir: 0 },
    meta: { x: 326, y: 308, dir: 315, ancho: 56, largo: 104, unSentido: true },
    lineas: [0, 1, 2, 3, 4, 5].map((i) => {
      const y = 110.5 + i * 79;
      return [289, y - 37, 384, y + 58];
    }),
  },
  {
    nombre: 'Batería',
    tiempos: { oro: 12, plata: 18, bronce: 30 },
    penalizacion: 5,
    choque: 3,
    limites: rect(16, 16, 368, 608),
    paredes: [],
    coches: [...bayCars(3), { x: 120, y: 360, dir: 90 }, { x: 300, y: 470, dir: 0 }],
    conos: [
      [200, 300],
      [240, 300],
      [60, 230],
      [340, 230],
    ],
    inicio: { x: 90, y: 540, dir: 0 },
    meta: { x: 230, y: 68, dir: 0, ancho: 60, largo: 104 },
    lineas: bays,
  },
  {
    nombre: 'Muros',
    tiempos: { oro: 18, plata: 26, bronce: 40 },
    penalizacion: 5,
    choque: 3,
    limites: rect(16, 16, 368, 608),
    paredes: [rect(16, 300, 250, 22), rect(230, 440, 22, 184)],
    coches: [...bayCars(1), { x: 150, y: 440, dir: 90 }],
    conos: [
      [330, 390],
      [280, 210],
      [140, 210],
    ],
    inicio: { x: 80, y: 560, dir: 0 },
    meta: { x: 110, y: 68, dir: 0, ancho: 60, largo: 104 },
    lineas: bays,
  },
  {
    nombre: 'En línea',
    tiempos: { oro: 20, plata: 30, bronce: 45 },
    penalizacion: 5,
    choque: 3,
    limites: rect(16, 16, 368, 608),
    paredes: [],
    coches: [
      [358, 190],
      [358, 100],
      [358, 418],
      [358, 510],
      [44, 160],
      [44, 260],
    ]
      .map(([x, y]) => ({ x, y, dir: 0 }))
      .concat({ x: 44, y: 450, dir: 180 }),
    conos: [
      [316, 230],
      [316, 378],
    ],
    inicio: { x: 285, y: 540, dir: 0 },
    meta: { x: 356, y: 304, dir: 0, ancho: 56, largo: 136 },
    lineas: [
      [326, 236, 384, 236],
      [326, 372, 384, 372],
      [326, 236, 326, 372],
    ],
  },
  {
    nombre: 'Maniobras',
    tiempos: { oro: 35, plata: 50, bronce: 75 },
    penalizacion: 5,
    choque: 3,
    limites: rect(20, 20, 155, 440),
    paredes: [rect(20, 150, 28, 40)],
    coches: [
      { x: 153, y: 404, dir: 0 },
      { x: 153, y: 316, dir: 180 },
      { x: 66, y: 42, dir: 90 },
    ],
    conos: [],
    inicio: { x: 97, y: 270, dir: 0 },
    meta: { x: 52, y: 402, dir: 180, ancho: 56, largo: 108, unSentido: true },
    lineas: [
      [20, 344, 84, 344],
      [84, 344, 84, 460],
    ],
  },
].map(normalizeLevel);
