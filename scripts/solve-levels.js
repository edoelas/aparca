/* Resuelve los niveles del juego y guarda las soluciones para los tests.
   Uso: npm run solve            busca las que faltan o ya no sirven
        npm run solve -- --all   las busca todas de nuevo */
import { isMainThread, parentPort } from 'node:worker_threads';
import { HIDDEN_LEVELS, LEVELS } from '../src/game/levels.js';
import { followSolution } from '../tests/unit/driver.js';
import { isPerfect, readSolutions, saveSolutions, solve } from './solver.js';
import { runInWorkers } from './worker-pool.js';

const ALL = [...LEVELS, ...HIDDEN_LEVELS];

async function main() {
  const solutions = await readSolutions();
  const isSolved = (level) =>
    !process.argv.includes('--all') &&
    solutions[level.nombre] &&
    isPerfect(followSolution(level, solutions[level.nombre]));
  const pending = ALL.filter((level) => !isSolved(level));
  await runInWorkers(import.meta.url, pending, ({ nombre, solution }) => {
    solutions[nombre] = solution;
  });
  for (const level of ALL) {
    const solution = solutions[level.nombre];
    if (solution) {
      console.log(`✔ ${level.nombre}`);
    } else {
      process.exitCode = 1;
      console.log(`✖ ${level.nombre}: no se ha encontrado solución`);
    }
  }
  await saveSolutions(solutions, ALL.map(({ nombre }) => nombre));
}

if (isMainThread) {
  await main();
} else {
  parentPort.on('message', (level) =>
    parentPort.postMessage({ nombre: level.nombre, solution: solve(level) }),
  );
}
