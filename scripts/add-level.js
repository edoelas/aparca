/* Añade al juego un nivel descargado del editor: lo comprueba, busca cómo superarlo, pone los tiempos de las
   medallas y lo coloca al final de su grupo.
   Uso: npm run add-level -- <archivo.json> <grupo> "<nombre en inglés>" "<nombre en catalán>" */
import { access, readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { findProblem } from '../src/editor/level-check.js';
import { formatLevel, parseLevel } from '../src/game/level.js';
import { LEVELS, LEVEL_GROUPS } from '../src/game/levels.js';
import es from '../src/i18n/es.js';
import { readSolutions, saveSolutions, solve, suggestedTimes } from './solver.js';

const ORDER = new URL('../src/levels/index.json', import.meta.url);
const NAMES = new URL('../src/i18n/level-names.json', import.meta.url);

const stop = (message) => {
  console.error(`✖ ${message}`);
  process.exit(1);
};
const toFilename = (name) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const { positionals } = parseArgs({ allowPositionals: true });
const [path, group, en, ca] = positionals;
const groups = LEVEL_GROUPS.map(({ id }) => id);
if (!ca) stop('Uso: npm run add-level -- <archivo.json> <grupo> "<nombre en inglés>" "<nombre en catalán>"');
if (!groups.includes(group)) stop(`No existe el grupo "${group}". Hay: ${groups.join(', ')}`);

let level;
try {
  level = parseLevel(await readFile(path, 'utf8'));
} catch (error) {
  stop(error.key ? `${es[error.key]}${error.detail}` : `No se puede leer "${path}"`);
}
const { nombre } = level;
const file = toFilename(nombre);
if (!file) stop('El nivel no tiene nombre: pónselo en los ajustes del editor');
if (LEVELS.some((other) => other.nombre === nombre)) stop(`Ya hay un nivel que se llama "${nombre}"`);
const target = new URL(`../src/levels/${file}.json`, import.meta.url);
if (file === 'index' || (await access(target).then(() => true, () => false))) stop(`Ya existe src/levels/${file}.json: cambia el nombre`);
if (group === 'valet' && !level.plazas) stop('Los niveles de aparcacoches necesitan más de una plaza');
const problem = findProblem(level);
if (problem) stop(es[problem.key]);

console.log(`Buscando cómo superar "${nombre}"…`);
const solution = solve(level);
if (!solution) stop('No se ha encontrado cómo superarlo sin choques: prueba a dejar más espacio');
level.tiempos = suggestedTimes(level, solution);

const order = JSON.parse(await readFile(ORDER, 'utf8'));
order[group].push(file);
const names = Object.entries({ ...JSON.parse(await readFile(NAMES, 'utf8')), [nombre]: { en, ca } });
await writeFile(target, `${formatLevel(level)}\n`);
await writeFile(ORDER, `${JSON.stringify(order, null, 2)}\n`);
await writeFile(NAMES, `{\n${names.map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n')}\n}\n`);
await saveSolutions(
  { ...(await readSolutions()), [nombre]: solution },
  LEVEL_GROUPS.flatMap(({ id, levels }) => [...levels.map((other) => other.nombre), ...(id === group ? [nombre] : [])]),
);
const { oro, plata, bronce } = level.tiempos;
console.log(`✔ Añadido al final de "${group}", con medallas de ${oro} / ${plata} / ${bronce} s.
  Tiempos: src/levels/${file}.json. Orden: src/levels/index.json.`);
