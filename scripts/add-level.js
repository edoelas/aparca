/* Añade al juego un nivel descargado del editor: lo comprueba, busca cómo superarlo, pone los tiempos de las
   medallas y lo coloca al final de su ciudad.
   Uso: npm run add-level -- <archivo.json> <ciudad> "<nombre en inglés>" "<nombre en catalán>" */
import { access, readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { findProblem } from '../src/editor/level-check.js';
import { formatLevel, parseLevel } from '../src/game/level.js';
import { HIDDEN_LEVELS, LEVELS, LEVELS_BY_CITY } from '../src/game/levels.js';
import es from '../src/i18n/es.js';
import { readSolutions, saveSolutions, solve } from './solver.js';
import { medalTimes } from './medals.js';
import { race } from './racer.js';
import { readRoutes, saveRoutes } from './routes.js';

const ORDER = new URL('../src/levels/index.json', import.meta.url);
const CODES = new URL('../src/game/progress-order.json', import.meta.url);
const NAMES = new URL('../src/i18n/level-names.json', import.meta.url);

const stop = (message) => {
  console.error(`✖ ${message}`);
  process.exit(1);
};
const toFilename = (name) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const { positionals } = parseArgs({ allowPositionals: true });
const [path, city, en, ca] = positionals;
const cities = LEVELS_BY_CITY.map(({ city: id }) => id);
if (!ca) stop('Uso: npm run add-level -- <archivo.json> <ciudad> "<nombre en inglés>" "<nombre en catalán>"');
if (!cities.includes(city)) stop(`No existe la ciudad "${city}". Hay: ${cities.join(', ')}`);

let level;
try {
  level = parseLevel(await readFile(path, 'utf8'));
} catch (error) {
  stop(error.key ? `${es[error.key]}${error.detail}` : `No se puede leer "${path}"`);
}
const { nombre } = level;
const file = toFilename(nombre);
if (!file) stop('El nivel no tiene nombre: pónselo en los ajustes del editor');
if ([...LEVELS, ...HIDDEN_LEVELS].some((other) => other.nombre === nombre)) stop(`Ya hay un nivel que se llama "${nombre}"`);
const target = new URL(`../src/levels/${file}.json`, import.meta.url);
if (file === 'index' || (await access(target).then(() => true, () => false))) stop(`Ya existe src/levels/${file}.json: cambia el nombre`);
const problem = findProblem(level);
if (problem) stop(es[problem.key]);

console.log(`Buscando cómo superar "${nombre}"…`);
const solution = solve(level);
if (!solution) stop('No se ha encontrado cómo superarlo sin choques: prueba a dejar más espacio');
console.log('Buscando el mejor tiempo, para las medallas (alrededor de un minuto)…');
const fastest = race(level);
if (!fastest) stop('No se ha encontrado una ruta rápida: prueba a dejar más espacio');
level.tiempos = medalTimes(level, fastest.route, solution);

const order = JSON.parse(await readFile(ORDER, 'utf8'));
order[city].push(file);
const names = Object.entries({ ...JSON.parse(await readFile(NAMES, 'utf8')), [nombre]: { en, ca } });
// Siempre al final: el código de progreso depende de la posición
const codes = JSON.parse(await readFile(CODES, 'utf8'));
if (!codes.includes(nombre)) codes.push(nombre);
await writeFile(CODES, `${JSON.stringify(codes, null, 2)}\n`);
await writeFile(target, `${formatLevel(level)}\n`);
await writeFile(ORDER, `${JSON.stringify(order, null, 2)}\n`);
await writeFile(NAMES, `{\n${names.map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n')}\n}\n`);
const allNames = [
  ...LEVELS_BY_CITY.flatMap(({ city: id, levels }) => [...levels.map((other) => other.nombre), ...(id === city ? [nombre] : [])]),
  ...HIDDEN_LEVELS.map((other) => other.nombre),
];
await saveSolutions({ ...(await readSolutions()), [nombre]: solution }, allNames);
await saveRoutes({ ...(await readRoutes()), [nombre]: fastest.route }, allNames);
const { oro, plata, bronce } = level.tiempos;
console.log(`✔ Añadido al final de "${city}", con un mejor tiempo de ${fastest.time} s y medallas de ${oro} / ${plata} / ${bronce} s.
  Tiempos: src/levels/${file}.json. Orden: src/levels/index.json.`);
