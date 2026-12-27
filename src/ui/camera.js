/* Cámara elegida por el jugador: fija o girando con el coche. Empieza fija. */
import { storage } from './storage.js';

let turning = false;

export const hasTurningCamera = () => turning;

export function setTurningCamera(value) {
  turning = value;
  storage.setTurningCamera(value);
}

export function initCamera() {
  turning = storage.getTurningCamera() ?? false;
}
