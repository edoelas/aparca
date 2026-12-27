/* Plazas de un nivel. Lo normal es que haya una, "meta"; con más ("plazas") hay que aparcar un coche
   en cada una, en cualquier orden, y cada coche se queda donde se deja. */
import { corners, toRadians } from './geometry.js';

/** Las que caben en un nivel, contando "meta". */
export const MAX_GOALS = 12;

export const goalsOf = ({ meta, plazas = [] }) => [meta, ...plazas];

export const goalOutline = ({ x, y, dir, largo, ancho }) => corners(x, y, toRadians(dir), largo, ancho);
