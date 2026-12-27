/* Niveles incluidos en el juego. Cada uno es un archivo de src/levels, con el mismo formato que descarga
   el editor, y src/levels/index.json dice en qué grupo va y en qué orden se juegan. */
import { CITIES, DEFAULT_CITY } from './cities.js';
import { normalizeLevel } from './level.js';
import order from '../levels/index.json' with { type: 'json' };

const load = async (file) => {
  const { default: level } = await import(`../levels/${file}.json`, { with: { type: 'json' } });
  return normalizeLevel(level);
};

/** [{ id, levels }]: las ciudades y, después, los grupos especiales. El id es también la clave de sus textos. */
export const LEVEL_GROUPS = await Promise.all(
  Object.entries(order).map(async ([id, files]) => ({ id, levels: await Promise.all(files.map(load)) })),
);

export const LEVELS = LEVEL_GROUPS.flatMap(({ levels }) => levels);

const builtinGroup = (level) => LEVEL_GROUPS.find(({ levels }) => levels.includes(level))?.id;

/** Ciudad de un nivel del juego o de uno propio. */
export const cityOf = (level) => {
  const group = builtinGroup(level);
  return CITIES.includes(group) ? group : (level.ciudad ?? DEFAULT_CITY);
};

/** Grupo de un nivel del juego; los propios cuentan como de su ciudad. */
export const groupOf = (level) => builtinGroup(level) ?? cityOf(level);
