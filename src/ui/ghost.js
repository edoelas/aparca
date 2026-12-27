/* Fantasma del nivel abierto: lo carga, graba el intento actual y lo sustituye si es mejor. */
import { decodeGhost, encodeGhost, ghostAt, isBetterGhost, recordPoint } from '../game/ghost.js';
import { storage } from './storage.js';

let visible = true;
let saved = null;
let points = [];

export const hasGhost = () => visible;

export function setGhost(value) {
  visible = value;
  storage.setGhostVisible(value);
}

export function initGhost() {
  visible = storage.getGhostVisible() ?? true;
}

/** Al empezar un intento. "id" distingue el nivel en lo guardado. */
export function startGhost(id, level) {
  points = [];
  saved = decodeGhost(storage.getGhost(id), level);
}

export const recordGhost = (game) => recordPoint(points, game);

export function finishGhost(id, level, total) {
  if (isBetterGhost(points, total, saved)) storage.setGhost(id, encodeGhost({ total, points }, level));
}

/**
 * Posición del fantasma en este momento de la partida, o null si no hay que dibujarlo.
 * @param lag segundos que lo dibujado va por detrás de la partida
 */
export const currentGhost = (game, lag = 0) =>
  visible && saved && game.started ? ghostAt(saved.points, Math.max(0, game.time - lag)) : null;
