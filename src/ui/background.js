/* Fondo elegido por el jugador: el entorno decorado o un color liso. */
import { storage } from './storage.js';

let decorated = true;

export const hasScenery = () => decorated;

export function setScenery(value) {
  decorated = value;
  storage.setScenery(value);
}

export function initBackground() {
  decorated = storage.getScenery() ?? true;
}
