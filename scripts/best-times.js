/* Busca el mejor tiempo posible de cada nivel y lo compara con sus medallas.
   Uso: npm run best-times                           todos los niveles
        npm run best-times -- "Muros" "Zigzag"       solo esos
        npm run best-times -- --seconds=120 "Muros"  buscando más rato (por defecto, 40 s por coche)
   Guarda las rutas en scripts/best-routes.json y solo las cambia si encuentra otra mejor, así que repetirlo
   nunca empeora el resultado. No toca las medallas. */
import { readFile, writeFile } from 'node:fs/promises';
import { isMainThread, parentPort } from 'node:worker_threads';
import { LEVELS } from '../src/game/levels.js';
import { race, routeTime } from './racer.js';
import { runInWorkers } from './worker-pool.js';

const FILE = new URL('./best-routes.json', import.meta.url);

const readRoutes = () => readFile(FILE, 'utf8').then(JSON.parse, () => ({}));

function saveRoutes(routes) {
  const lines = LEVELS.filter(({ nombre }) => routes[nombre])
    .map(({ nombre }) => `  ${JSON.stringify(nombre)}: ${JSON.stringify(routes[nombre])}`);
  return writeFile(FILE, `{\n${lines.join(',\n')}\n}\n`);
}

function report({ nombre, tiempos }, time) {
  if (time === Infinity) return `✖ ${nombre}: no se ha encontrado ninguna ruta`;
  const { oro, plata, bronce } = tiempos;
  const warning = time > oro ? '  ⚠ el oro pide menos que el mejor tiempo conocido' : '';
  return `${time.toFixed(1).padStart(6)} s  ${nombre} (medallas: ${oro} / ${plata} / ${bronce})${warning}`;
}

async function main() {
  const args = process.argv.slice(2);
  const option = args.find((arg) => arg.startsWith('--seconds='));
  const seconds = option ? Number(option.split('=')[1]) : 40;
  const names = args.filter((arg) => !arg.startsWith('--'));
  const unknown = names.filter((name) => !LEVELS.some(({ nombre }) => nombre === name));
  if (unknown.length || !(seconds > 0)) {
    console.error(unknown.length ? `No hay ningún nivel que se llame: ${unknown.join(', ')}` : '--seconds tiene que ser un número mayor que 0');
    process.exitCode = 1;
    return;
  }

  const routes = await readRoutes();
  const levels = LEVELS.filter(({ nombre }) => !names.length || names.includes(nombre));
  // Los de varios coches tardan más: van primero para no quedarse solos al final
  const tasks = levels
    .toSorted((a, b) => (b.plazas?.length ?? 0) - (a.plazas?.length ?? 0))
    .map(({ nombre }) => ({ nombre, seconds, known: routes[nombre] }));
  let done = 0;
  await runInWorkers(import.meta.url, tasks, ({ nombre, found }) => {
    const level = LEVELS.find((other) => other.nombre === nombre);
    // La guardada puede no valer ya, si ha cambiado el nivel
    const known = routes[nombre] ? routeTime(level, routes[nombre]) : Infinity;
    if (found && found.time < known) routes[nombre] = found.route;
    else if (known === Infinity) delete routes[nombre];
    console.log(`[${++done}/${tasks.length}] ${report(level, Math.min(known, found?.time ?? Infinity))}`);
  });
  await saveRoutes(routes);
}

if (isMainThread) {
  await main();
} else {
  parentPort.on('message', ({ nombre, seconds, known }) => {
    const level = LEVELS.find((other) => other.nombre === nombre);
    parentPort.postMessage({ nombre, found: race(level, { seconds, known }) });
  });
}
