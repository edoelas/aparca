import { CAR } from '../../src/game/car.js';
import { createGame, stepGame } from '../../src/game/simulation.js';

const DT = 1 / 120;
const BRAKING = 220;
const PEDAL = 0.6;

/**
 * Conduce un nivel con la física real siguiendo tramos [distancia, volante]: para, gira el volante,
 * recorre el tramo y frena. Devuelve la partida al terminar.
 */
export function followSolution(level, solution) {
  const game = createGame(level);
  /** Frena y gira el volante; sigue en cuanto está en su sitio. */
  const turnWheel = (steer) => {
    const isReady = () => !game.car.speed && Math.abs(game.car.steer - steer * CAR.maxSteer) < 1e-9;
    while (!isReady() && !game.won) stepGame(game, { steer, speed: 0 }, DT);
  };
  for (const [distance, steer] of solution) {
    turnWheel(steer);
    let left = Math.abs(distance);
    for (let i = 0; i < 60 / DT && left > 0.1 && !game.crashes; i++) {
      const brake = game.car.speed ** 2 / (2 * BRAKING) >= left - 0.2;
      stepGame(game, { steer, speed: brake ? 0 : Math.sign(distance) * PEDAL }, DT);
      left -= Math.abs(game.car.speed) * DT;
    }
  }
  // Quieto en la plaza hasta que el juego lo dé por bueno
  for (let i = 0; i < 1 / DT; i++) stepGame(game, { steer: 0, speed: 0 }, DT);
  return game;
}
