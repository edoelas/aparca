/* Avisos sobre un nivel válido que no se podría jugar bien. */
import { parkedOutline, placeCar } from '../game/car.js';
import { createGame, isParked, obstaclesHit } from '../game/simulation.js';

/** @returns { key, outlines }: la clave del aviso y los contornos que hay que señalar; o null */
export function findProblem(level) {
  if (obstaclesHit(level, placeCar(level.inicio)).length) {
    return { key: 'warnStart', outlines: [parkedOutline(level.inicio, 4)] };
  }
  if (obstaclesHit(level, placeCar(level.meta)).length) {
    return { key: 'warnGoal', outlines: [parkedOutline(level.meta, 4)] };
  }
  if (isParked(createGame(level))) {
    return { key: 'warnSolved', outlines: [parkedOutline(level.inicio, 4)] };
  }
  return null;
}
