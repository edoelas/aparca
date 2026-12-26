/* Animaciones de celebración, conos y ventanas. Mientras el jugador no elija, mandan las preferencias
   de su sistema: hay a quien el movimiento le marea. */
import { storage } from './storage.js';

let enabled = true;

export const hasMotion = () => enabled;

function apply(value) {
  enabled = value;
  document.documentElement.dataset.motion = enabled ? 'on' : 'off';
}

export function setMotion(value) {
  apply(value);
  storage.setMotion(value);
}

export function initMotion() {
  apply(storage.getMotion() ?? !matchMedia('(prefers-reduced-motion: reduce)').matches);
}
