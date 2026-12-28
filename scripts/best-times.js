/* Busca el mejor tiempo posible de cada nivel y lo compara con sus medallas.
   Uso: npm run best-times                           todos los niveles
        npm run best-times -- "Muros" "Zigzag"       solo esos
        npm run best-times -- --seconds=120 "Muros"  buscando más rato (por defecto, 40 s por coche)
        npm run best-times -- --medals "Muros"       pone las medallas que le corresponden; solo busca si no hay ruta
        npm run best-times -- --link "Muros"         sin buscar: el enlace para ver la ruta guardada
   Guarda las rutas en scripts/best-routes.json y solo las cambia si encuentra otra mejor, así que repetirlo
   nunca empeora el resultado. */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { isMainThread, parentPort } from 'node:worker_threads';
import { parseArgs } from 'node:util';
import { formatLevel } from '../src/game/level.js';
import { SHARE_URL, addReplay, encodeLevel } from '../src/game/level-link.js';
import { HIDDEN_LEVELS, LEVELS } from '../src/game/levels.js';
import { recordStep } from '../src/game/replay.js';
import { medalTimes } from './medals.js';
import { playRoute, race, routeTime } from './racer.js';
import { readRoutes, saveRoutes } from './routes.js';
import { readSolutions } from './solver.js';
import { runInWorkers } from './worker-pool.js';

const FOLDER = new URL('../src/levels/', import.meta.url);

const ALL = [...LEVELS, ...HIDDEN_LEVELS];
const levelNamed = (name) => ALL.find(({ nombre }) => nombre === name);
const describe = ({ oro, plata, bronce }) => `${oro} / ${plata} / ${bronce}`;

function report({ nombre, tiempos }, time) {
  if (time === Infinity) return `✖ ${nombre}: no se ha encontrado ninguna ruta`;
  const warning = time > tiempos.oro ? '  ⚠ el oro pide menos que el mejor tiempo conocido' : '';
  return `${time.toFixed(1).padStart(6)} s  ${nombre} (medallas: ${describe(tiempos)})${warning}`;
}

async function search(names, seconds, routes) {
  // Los de varios coches tardan más: van primero para no quedarse solos al final
  const tasks = names
    .map(levelNamed)
    .toSorted((a, b) => (b.plazas?.length ?? 0) - (a.plazas?.length ?? 0))
    .map(({ nombre }) => ({ nombre, seconds, known: routes[nombre] }));
  let done = 0;
  await runInWorkers(import.meta.url, tasks, ({ nombre, found }) => {
    const level = levelNamed(nombre);
    // La guardada puede no valer ya, si ha cambiado el nivel
    const known = routes[nombre] ? routeTime(level, routes[nombre]) : Infinity;
    if (found && found.time < known) routes[nombre] = found.route;
    else if (known === Infinity) delete routes[nombre];
    console.log(`[${++done}/${tasks.length}] ${report(level, Math.min(known, found?.time ?? Infinity))}`);
  });
  await saveRoutes(routes, ALL.map(({ nombre }) => nombre));
}

/** Cambia solo la línea de los tiempos en el archivo de cada nivel. */
async function updateMedals(names, routes) {
  const solutions = await readSolutions();
  for (const file of await readdir(FOLDER)) {
    const url = new URL(file, FOLDER);
    const text = await readFile(url, 'utf8');
    const { nombre } = JSON.parse(text);
    if (!names.includes(nombre) || !routes[nombre] || !solutions[nombre]) continue;
    const { tiempos } = levelNamed(nombre);
    const times = medalTimes(levelNamed(nombre), routes[nombre], solutions[nombre]);
    await writeFile(url, text.replace(/"tiempos":\s*\{[^}]*\}/, () => `"tiempos": ${JSON.stringify(times)}`));
    console.log(`${nombre}: ${describe(tiempos)} → ${describe(times)}`);
  }
}

async function replayLink(name, routes) {
  const level = levelNamed(name);
  const time = routes[name] ? routeTime(level, routes[name]) : Infinity;
  if (time === Infinity) return 'aún no hay ruta: búscala sin --link';
  const samples = [];
  playRoute(level, routes[name], (input, game) => recordStep(samples, input, game));
  return `${SHARE_URL}#${await addReplay(await encodeLevel(formatLevel(level)), { samples, total: time })}`;
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { seconds: { type: 'string', default: '40' }, medals: { type: 'boolean' }, link: { type: 'boolean' } },
  });
  const unknown = positionals.filter((name) => !levelNamed(name));
  if (unknown.length || !(Number(values.seconds) > 0)) {
    console.error(unknown.length ? `No hay ningún nivel que se llame: ${unknown.join(', ')}` : '--seconds tiene que ser un número mayor que 0');
    process.exitCode = 1;
    return;
  }
  const names = positionals.length ? positionals : LEVELS.map(({ nombre }) => nombre);
  const routes = await readRoutes();
  if (values.link) {
    for (const name of names) console.log(`${name}: ${await replayLink(name, routes)}`);
    return;
  }
  const isKnown = (name) => routes[name] && routeTime(levelNamed(name), routes[name]) < Infinity;
  await search(values.medals ? names.filter((name) => !isKnown(name)) : names, Number(values.seconds), routes);
  if (values.medals) await updateMedals(names, routes);
}

if (isMainThread) {
  await main();
} else {
  parentPort.on('message', ({ nombre, seconds, known }) =>
    parentPort.postMessage({ nombre, found: race(levelNamed(nombre), { seconds, known }) }),
  );
}
