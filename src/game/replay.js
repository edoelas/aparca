/* Repeticiones: los mandos de una partida, paso a paso. Al volver a aplicarlos, la física da la misma partida,
   con sus choques y sus conos. Por eso, si cambia la física, las repeticiones ya compartidas dejan de valer:
   "total" permite darse cuenta. */
import { LevelError } from './level.js';

/** Finura de los mandos. Con 240, lo que avanza una tecla en un paso es un número entero. */
const SCALE = 240;
const STEPS_PER_SECOND = 120;
const MAX_STEPS = STEPS_PER_SECOND * 200; // más larga no se comparte: el enlace sería enorme
const LEAD = STEPS_PER_SECOND * 2; // lo que se guarda de antes de arrancar, por si se ha girado el volante

/** Los mandos tal como se guardan. La partida se conduce ya con estos, para que la repetición sea exacta. */
export const quantize = ({ steer, speed }) => ({
  steer: Math.round(steer * SCALE) / SCALE,
  speed: Math.round(speed * SCALE) / SCALE,
});

/** Apunta un paso en "samples". Se llama antes de que avance la partida. */
export function recordStep(samples, input, { started, car }) {
  if (!started && !input.speed) {
    // Mientras no se arranca solo importa cómo queda el volante
    if (!input.steer && !car.steer) samples.length = 0;
    else if (samples.length >= LEAD) samples.shift();
  }
  if (samples.length <= MAX_STEPS) samples.push(quantize(input));
}

export const canShare = (samples) => samples.length > 0 && samples.length <= MAX_STEPS;

/** Números de una repetición: el tiempo en décimas y, después, tramos [pasos, cambio de volante, cambio de marcha]. */
export function packReplay({ samples, total }) {
  const runs = [];
  let last = [0, 0];
  for (const { steer, speed } of samples) {
    const now = [Math.round(steer * SCALE), Math.round(speed * SCALE)];
    const change = now.map((value, i) => value - last[i]);
    const run = runs.at(-1);
    if (run && run[1] === change[0] && run[2] === change[1]) run[0]++;
    else runs.push([1, ...change]);
    last = now;
  }
  return [Math.round(total * 10), ...runs.flat()];
}

/** Lo contrario de packReplay. Viene de un enlace ajeno: lanza un error si algo no cuadra. */
export function unpackReplay(numbers) {
  const fail = () => {
    throw new LevelError('errReplay');
  };
  if (!Array.isArray(numbers) || numbers.length % 3 !== 1 || !numbers.every(Number.isInteger)) fail();
  const [tenths, ...runs] = numbers;
  const samples = [];
  let [steer, speed] = [0, 0];
  for (let i = 0; i < runs.length; i += 3) {
    const steps = runs[i];
    if (steps < 1 || samples.length + steps > MAX_STEPS) fail();
    for (let n = 0; n < steps; n++) {
      steer += runs[i + 1];
      speed += runs[i + 2];
      if (Math.abs(steer) > SCALE || Math.abs(speed) > SCALE) fail();
      samples.push({ steer: steer / SCALE, speed: speed / SCALE });
    }
  }
  if (!samples.length || tenths < 0) fail();
  return { samples, total: tenths / 10 };
}
