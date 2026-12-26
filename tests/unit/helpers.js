import { rect } from '../../src/game/geometry.js';
import { normalizeLevel } from '../../src/game/level.js';

/** Nivel amplio y vacío: el coche sale mirando hacia arriba y la meta queda lejos. */
export const makeLevel = (changes = {}) =>
  normalizeLevel({
    limites: rect(0, 0, 600, 600),
    inicio: { x: 300, y: 400, dir: 0 },
    meta: { x: 60, y: 80, dir: 0, ancho: 60, largo: 104 },
    ...changes,
  });
