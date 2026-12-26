/* Catálogo de piezas con las que se montan las ciudades. Una pieza colocada es { kind, x, y, color } con
   "radius" si es redonda o "w" y "h" si no; x e y son su centro y "color", un número de 0 a 1.
   Cada tipo define:
     draw(ctx, pieza, colores)
     height    altura, para la sombra; sin ella, la pieza está a ras de suelo
     outline   contorno de la base, si no es un rectángulo ni un círculo
     spread    parte del radio que da sombra, si las hojas dejan pasar la luz
     light     qué tapa de la luz de las farolas: "body", toda la pieza, o "crown", media copa */
import { BUILDINGS } from './buildings.js';
import { DETAILS } from './details.js';
import { GROUNDS } from './grounds.js';
import { PLANTS } from './plants.js';

export const PIECES = { ...GROUNDS, ...DETAILS, ...BUILDINGS, ...PLANTS };
