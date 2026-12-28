/* Fantasma: el recorrido del mejor intento, para verlo repetido mientras se vuelve a jugar.
   Se anota la posición del coche varias veces por segundo de partida. */
import { carCenter } from './car.js';

const RATE = 10; // anotaciones por segundo
const MAX_POINTS = RATE * 180; // un intento más largo no se guarda, para no llenar el navegador
const JUMP = 60; // más distancia entre dos anotaciones es un coche nuevo, no un movimiento
const POSITION = 10; // se guarda en décimas de unidad
const ANGLE = 1000; // y en milésimas de radián

/** Va llenando "points" con el centro y el ángulo del coche. Se llama en cada paso de la partida. */
export function recordPoint(points, { time, car, started }) {
  if (!started) return;
  while (points.length <= Math.floor(time * RATE) && points.length <= MAX_POINTS) {
    const { x, y, angle } = carCenter(car);
    points.push([x, y, angle]);
  }
}

/** Dónde estaba el fantasma a los "time" segundos; al acabar, se queda aparcado. */
export function ghostAt(points, time) {
  const at = Math.min(time * RATE, points.length - 1);
  const [a, b] = [points[Math.floor(at)], points[Math.ceil(at)]];
  const isJump = Math.hypot(b[0] - a[0], b[1] - a[1]) > JUMP;
  const [x, y, angle] = a.map((value, i) => (isJump ? value : value + (b[i] - value) * (at % 1)));
  return { x, y, angle };
}

/** Distingue un nivel de otro por lo que influye al conducir. Así se descarta el fantasma si cambia. */
export function layoutKey({ limites, paredes, coches, conos, inicio, meta, plazas, enOrden }) {
  const text = JSON.stringify([limites, paredes, coches, conos, inicio, meta, ...(plazas ?? []), ...(enOrden ? ['enOrden'] : [])]);
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  return (hash >>> 0).toString(36);
}

/** Texto para guardarlo: cada anotación, como diferencia con la anterior. */
export function encodeGhost({ total, points }, level) {
  const rounded = points.map(([x, y, angle]) => [x * POSITION, y * POSITION, angle * ANGLE].map(Math.round));
  const steps = rounded.map((point, i) => point.map((value, k) => value - (rounded[i - 1]?.[k] ?? 0)));
  return JSON.stringify({ nivel: layoutKey(level), total, pasos: steps.flat() });
}

/** Lo contrario de encodeGhost; null si está dañado o es de otra versión del nivel. */
export function decodeGhost(text, level) {
  try {
    const { nivel, total, pasos } = JSON.parse(text);
    if (nivel !== layoutKey(level) || !Number.isFinite(total)) return null;
    if (!pasos.length || pasos.length % 3 || !pasos.every(Number.isInteger)) return null;
    const last = [0, 0, 0];
    const points = [];
    for (let i = 0; i < pasos.length; i += 3) {
      for (let k = 0; k < 3; k++) last[k] += pasos[i + k];
      points.push([last[0] / POSITION, last[1] / POSITION, last[2] / ANGLE]);
    }
    return { total, points };
  } catch {
    return null;
  }
}

/** ¿Hay que guardar este intento en lugar del anterior? */
export const isBetterGhost = (points, total, previous) =>
  points.length > 0 && points.length <= MAX_POINTS && (!previous || total < previous.total);
