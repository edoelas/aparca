/* Niveles incluidos en el juego. Cada uno es un archivo de src/levels, con el mismo formato que descarga
   el editor, y src/levels/index.json dice en qué ciudad va y en qué orden se juegan. */
import { DEFAULT_CITY } from './cities.js';
import { normalizeLevel } from './level.js';
import order from '../levels/index.json' with { type: 'json' };

const load = async (file) => {
  const { default: level } = await import(`../levels/${file}.json`, { with: { type: 'json' } });
  return normalizeLevel(level);
};

/** [{ city, levels }], en el orden en que se juegan. */
export const LEVELS_BY_CITY = await Promise.all(
  Object.entries(order).map(async ([city, files]) => ({ city, levels: await Promise.all(files.map(load)) })),
);

export const LEVELS = LEVELS_BY_CITY.flatMap(({ levels }) => levels);

/** Ciudad de un nivel del juego o de uno propio. */
export const cityOf = (level) =>
  LEVELS_BY_CITY.find(({ levels }) => levels.includes(level))?.city ?? level.ciudad ?? DEFAULT_CITY;
