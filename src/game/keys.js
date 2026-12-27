/* Conducir con teclas: mientras se mantiene una, el mando avanza poco a poco hacia su tope. */
import { clamp } from './geometry.js';

/** Recorrido por segundo de cada mando, que va de -1 a 1. */
export const KEY_RATES = { steer: 2, speed: 1.5 };

/** Posición del mando tras "dt" segundos con la tecla de ese sentido (-1 o 1) pulsada. */
export const pressKey = (axis, value, direction, dt) => clamp(value + direction * KEY_RATES[axis] * dt);
