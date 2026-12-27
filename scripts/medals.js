/* Tiempos de las medallas a partir de la ruta más rápida que se conoce.
   - Oro: difícil. Pide encontrar una estrategia parecida a la mejor y hacerla casi limpia.
   - Plata: a mitad de camino. Sale en pocos intentos.
   - Bronce: conducir con calma, sin más prisa que no cometer un error gordo. */
import { CAR } from '../src/game/car.js';
import { scoreGame } from '../src/game/score.js';
import { playRoute } from './racer.js';
import { collisionTest } from './solver.js';

const TIGHT = 5; // a menos de esto de un obstáculo, se pasa justo

/** Lo que hace difícil repetir la ruta: segundos que dura, cambios de sentido y parte en la que se pasa justo. */
export function difficultyOf(level, route) {
  let changes = 0;
  let tight = 0;
  let total = 0;
  let gear = 0;
  let scene = null;
  let isTight;
  let steps = 0;
  const game = playRoute(level, route, (input, now) => {
    if (now.scene !== scene) {
      // Empieza un coche: los anteriores ya son obstáculos
      scene = now.scene;
      isTight = collisionTest(scene, TIGHT);
      gear = 0;
    }
    const direction = Math.abs(now.car.speed) < 1 ? 0 : Math.sign(now.car.speed);
    if (direction && gear && direction !== gear) changes++;
    if (direction) gear = direction;
    if (!now.started || steps++ % 6) return;
    total++;
    if (isTight(now.car)) tight++;
  });
  return { time: scoreGame(game).total, changes, tight: tight / Math.max(1, total), cars: route.length };
}

/* Alguien sin prisa: velocidades a algo más de medio pedal, y acelerones y frenazos como los del juego */
const CALM = { forward: 63, reverse: 42, acceleration: 80, braking: 220, steering: 2.2 };

/** Segundos que se tarda en seguir la solución de los tests con calma, parando para girar el volante. */
export function calmTime(level, solution) {
  const { acceleration, braking } = CALM;
  let seconds = 0;
  for (const part of level.plazas ? solution : [solution]) {
    let wheel = 0;
    for (const [distance, steer] of part) {
      seconds += (Math.abs(steer - wheel) * CAR.maxSteer) / CALM.steering;
      wheel = steer;
      const length = Math.abs(distance);
      const top = distance > 0 ? CALM.forward : CALM.reverse;
      const reached = Math.min(top, Math.sqrt((2 * length * acceleration * braking) / (acceleration + braking)));
      const ramps = reached / acceleration + reached / braking;
      seconds += ramps + (length - (reached * ramps) / 2) / top;
    }
  }
  return seconds;
}

/** @param solution la solución de los tests, que es una forma sencilla de superar el nivel */
export function medalTimes(level, route, solution) {
  const { time, changes, tight, cars } = difficultyOf(level, route);
  const oro = Math.round(time * 1.3 + cars * 0.6 + changes * 0.4 + tight * 2);
  const bronce = Math.round(Math.max(oro * 2.15, calmTime(level, solution) * 0.85));
  return { oro, plata: Math.round(Math.sqrt(oro * bronce)), bronce };
}
