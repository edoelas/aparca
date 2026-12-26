/* Niveles incluidos en el juego, en el orden en que se juegan. Cada uno es un archivo de src/levels,
   con el mismo formato que descarga el editor. */
import { normalizeLevel } from './level.js';
import espigaInvertida from '../levels/espiga-invertida.json' with { type: 'json' };
import bateria from '../levels/bateria.json' with { type: 'json' };
import muros from '../levels/muros.json' with { type: 'json' };
import enLinea from '../levels/en-linea.json' with { type: 'json' };
import maniobras from '../levels/maniobras.json' with { type: 'json' };

export const LEVELS = [espigaInvertida, bateria, muros, enLinea, maniobras].map(normalizeLevel);
