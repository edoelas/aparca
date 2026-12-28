/* Niveles incluidos en el juego. Cada uno es un archivo de src/levels, con el mismo formato que descarga
   el editor, y src/levels/index.json dice en qué ciudad va y en qué orden se juegan.
   Con "oculto": true en su archivo, un nivel no sale en el juego ni cuenta para los puntos: solo se llega a él
   con su enlace. */
import { DEFAULT_CITY } from './cities.js';
import { normalizeLevel } from './level.js';
import order from '../levels/index.json' with { type: 'json' };

const load = async (file) => {
  const { default: level } = await import(`../levels/${file}.json`, { with: { type: 'json' } });
  return { level: normalizeLevel(level), hidden: level.oculto === true };
};
const loaded = await Promise.all(
  Object.entries(order).map(async ([city, files]) => ({ city, entries: await Promise.all(files.map(load)) })),
);
const pick = (entries, hidden) => entries.filter((entry) => entry.hidden === hidden).map(({ level }) => level);

/** [{ city, levels }], en el orden en que se juegan. */
export const LEVELS_BY_CITY = loaded.map(({ city, entries }) => ({ city, levels: pick(entries, false) }));

export const LEVELS = LEVELS_BY_CITY.flatMap(({ levels }) => levels);

/** Los que están en el repositorio pero no se muestran. */
export const HIDDEN_LEVELS = loaded.flatMap(({ entries }) => pick(entries, true));

/** Ciudad de un nivel del juego o de uno propio. */
export const cityOf = (level) =>
  LEVELS_BY_CITY.find(({ levels }) => levels.includes(level))?.city ?? level.ciudad ?? DEFAULT_CITY;
