/* Resuelve los niveles del juego y guarda las soluciones para los tests.
   Uso: npm run solve            busca las que faltan o ya no sirven
        npm run solve -- --all   las busca todas de nuevo */
import { isMainThread, parentPort } from 'node:worker_threads';
import { LEVELS } from '../src/game/levels.js';
import { followSolution } from '../tests/unit/driver.js';
import { isPerfect, readSolutions, saveSolutions, solve, suggestedTimes } from './solver.js';
import { runInWorkers } from './worker-pool.js';

async function main() {
  const solutions = await readSolutions();
  const isSolved = (level) =>
    !process.argv.includes('--all') &&
    solutions[level.nombre] &&
    isPerfect(followSolution(level, solutions[level.nombre]));
  const pending = LEVELS.filter((level) => !isSolved(level));
  await runInWorkers(import.meta.url, pending, ({ nombre, solution }) => {
    solutions[nombre] = solution;
  });
  for (const level of LEVELS) {
    const solution = solutions[level.nombre];
    if (solution) {
      const { oro, plata, bronce } = suggestedTimes(level, solution);
      console.log(`✔ ${level.nombre}: medallas orientativas ${oro} / ${plata} / ${bronce} s`);
    } else {
      process.exitCode = 1;
      console.log(`✖ ${level.nombre}: no se ha encontrado solución`);
    }
  }
  await saveSolutions(solutions, LEVELS.map(({ nombre }) => nombre));
}

if (isMainThread) {
  await main();
} else {
  parentPort.on('message', (level) =>
    parentPort.postMessage({ nombre: level.nombre, solution: solve(level) }),
  );
}
