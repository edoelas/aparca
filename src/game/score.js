import { PENALTY } from './simulation.js';

/** Medallas, de la mejor a la peor. Son también las claves de "tiempos" en los niveles. */
export const MEDALS = ['oro', 'plata', 'bronce'];

export const medalFor = (total, times) => MEDALS.find((medal) => total <= times[medal]) ?? null;

/** La medalla más fácil que aún no se ha conseguido; null si ya se tiene el oro. */
export const nextGoal = (best, times) =>
  MEDALS.findLast((medal) => best === null || best > times[medal]) ?? null;

export function scoreGame(game) {
  const { level } = game;
  // No cuenta la espera de confirmación de cada coche. Si el coche ya empieza aparcado, el reloj ni ha arrancado
  const driving = Math.max(0, game.time - game.waited - game.parkedTime);
  const cones = game.fallenCones.size;
  const conePenalty = cones * PENALTY.cone;
  const crashPenalty = game.crashes * PENALTY.crash;
  const total = Math.round((driving + conePenalty + crashPenalty) * 10) / 10;
  return {
    driving,
    cones,
    conePenalty,
    crashes: game.crashes,
    crashPenalty,
    total,
    medal: medalFor(total, level.tiempos),
  };
}

/** Medalla que se conseguiría aparcando ahora, y los segundos que quedan antes de perderla. */
export function medalInReach(game) {
  const { total, medal } = scoreGame(game);
  return { medal, left: medal ? game.level.tiempos[medal] - total : 0 };
}
