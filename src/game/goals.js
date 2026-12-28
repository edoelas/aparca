/* Plazas de un nivel. Lo normal es que haya una, "meta"; con más ("plazas") hay que aparcar un coche
   en cada una, en cualquier orden, y cada coche se queda donde se deja.
   Con "enOrden" se ocupan en el orden de la lista. Entonces una plaza puede estar encima de otra anterior: al
   llegarle el turno, el coche que la tapaba se marcha. */
import { corners, polygonsTouch, toRadians } from './geometry.js';

/** Las que caben en un nivel, contando "meta". */
export const MAX_GOALS = 12;

export const goalsOf = ({ meta, plazas = [] }) => [meta, ...plazas];

export const goalOutline = ({ x, y, dir, largo, ancho }) => corners(x, y, toRadians(dir), largo, ancho);

/** ¿Está una encima de otra? Que se toquen por el borde no cuenta. */
export const goalsOverlap = (a, b) =>
  polygonsTouch(...[a, b].map((goal) => goalOutline({ ...goal, largo: goal.largo - 2, ancho: goal.ancho - 2 })));

/** Plazas que siguen con su coche al empezar un turno, si se ocupan en orden: sus posiciones en la lista. */
export function occupiedAt(goals, turn) {
  let occupied = [];
  for (let i = 0; i <= turn && i < goals.length; i++) {
    occupied = occupied.filter((other) => !goalsOverlap(goals[other], goals[i]));
    if (i < turn) occupied.push(i);
  }
  return occupied;
}

/**
 * Plazas que se muestran en un turno, si se ocupan en orden: de las que están en el mismo sitio, solo la siguiente.
 * @param first posición en la lista de una plaza que se muestra en cualquier caso
 */
export function visibleAt(goals, turn, first = turn) {
  const visible = [first];
  for (let i = turn; i < goals.length; i++) {
    if (i !== first && !visible.some((other) => goalsOverlap(goals[other], goals[i]))) visible.push(i);
  }
  return visible;
}
