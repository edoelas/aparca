/* Avisos sobre un nivel válido que no se podría jugar bien. */
import { parkedOutline, placeCar } from '../game/car.js';
import { goalsOf, occupiedAt } from '../game/goals.js';
import { createGame, isParked, obstaclesHit, startIsGoal } from '../game/simulation.js';

/** @returns { key, outlines }: la clave del aviso y los contornos que hay que señalar; o null */
export function findProblem(level) {
  if (obstaclesHit(level, placeCar(level.inicio)).length) {
    return { key: 'warnStart', outlines: [parkedOutline(level.inicio, 4)] };
  }
  if (startIsGoal(level)) return { key: 'warnStartGoal', outlines: [parkedOutline(level.inicio, 4)] };
  const goals = goalsOf(level);
  for (const [turn, goal] of goals.entries()) {
    // Las demás plazas también acabarán con un coche; si van en orden, solo estorban las anteriores
    const isBusy = level.enOrden ? occupiedAt(goals, turn) : goals.keys().filter((i) => i !== turn).toArray();
    const others = isBusy.map((i) => goals[i]).map(({ x, y, dir }) => ({ x, y, dir }));
    const full = { ...level, coches: [...level.coches, ...others] };
    if (obstaclesHit(full, placeCar(goal)).length) {
      return { key: 'warnGoal', outlines: [parkedOutline({ x: goal.x, y: goal.y, dir: goal.dir }, 4)] };
    }
  }
  if (isParked(createGame(level))) {
    return { key: 'warnSolved', outlines: [parkedOutline(level.inicio, 4)] };
  }
  return null;
}
