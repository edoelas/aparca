/* Catálogo de piezas con las que se montan las ciudades. Una pieza colocada es { kind, x, y, color } con
   "radius" si es redonda o "w" y "h" si no; x e y son su centro y "color", un número de 0 a 1.
   Cada tipo define:
     draw(ctx, pieza, colores)
     height    altura, para la sombra; sin ella, la pieza está a ras de suelo
     outline   contorno visto desde arriba, si no es un rectángulo ni un círculo
     hole      contorno del patio, si lo tiene
     extras    otros volúmenes que sobresalen, como una chimenea: [{ outline, height }] */
import { BUILDINGS } from './buildings.js';
import { DETAILS } from './details.js';
import { GROUNDS } from './grounds.js';
import { PLANTS } from './plants.js';
import { boxOutline, circleOutline } from '../shapes.js';

export const PIECES = { ...GROUNDS, ...DETAILS, ...BUILDINGS, ...PLANTS };

/** Volúmenes de una pieza, para el motor de sombras (véase shadows.js). */
export function volumesOf(piece) {
  const { height, outline = piece.radius ? circleOutline : boxOutline, hole, extras } = PIECES[piece.kind];
  if (!height) return [];
  return [{ outline: outline(piece), hole: hole?.(piece), height }, ...(extras?.(piece) ?? [])];
}
