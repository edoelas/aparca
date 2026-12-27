/* Resuelve los niveles del juego y guarda las soluciones para los tests.
   Uso: npm run solve            busca las que faltan o ya no sirven
        npm run solve -- --all   las busca todas de nuevo */
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { LEVELS } from '../src/game/levels.js';
import { followSolution } from '../tests/unit/driver.js';
import { isPerfect, readSolutions, saveSolutions, solve, suggestedTimes } from './solver.js';

/** Reparte los niveles entre varios hilos, dejando libre la mitad del procesador. */
async function solveAll(levels) {
  const results = new Map();
  const pending = [...levels];
  const work = () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url));
      const next = () => {
        const level = pending.shift();
        if (level) worker.postMessage(level);
        else resolve(worker.terminate());
      };
      worker.on('error', reject);
      worker.on('message', ({ nombre, solution }) => {
        results.set(nombre, solution);
        next();
      });
      next();
    });
  const threads = Math.max(1, Math.min(levels.length, availableParallelism() >> 1));
  await Promise.all(Array.from({ length: threads }, work));
  return results;
}

async function main() {
  const solutions = await readSolutions();
  const isSolved = (level) =>
    !process.argv.includes('--all') &&
    solutions[level.nombre] &&
    isPerfect(followSolution(level, solutions[level.nombre]));
  for (const [name, solution] of await solveAll(LEVELS.filter((level) => !isSolved(level)))) {
    solutions[name] = solution;
  }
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
