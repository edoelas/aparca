/* Las rutas más rápidas que se conocen de los niveles incluidos, por su nombre. Ver racer.js. */
import { readFile, writeFile } from 'node:fs/promises';

const FILE = new URL('./best-routes.json', import.meta.url);

export const readRoutes = () => readFile(FILE, 'utf8').then(JSON.parse, () => ({}));

/** @param names niveles que se guardan, en orden */
export function saveRoutes(routes, names) {
  const lines = names
    .filter((name) => routes[name])
    .map((name) => `  ${JSON.stringify(name)}: ${JSON.stringify(routes[name])}`);
  return writeFile(FILE, `{\n${lines.join(',\n')}\n}\n`);
}
