/* Formato de los niveles. Las claves están en español porque forman parte de los JSON y enlaces
   ya compartidos: cambiarlas los rompería. */
import { CAR, VEHICLES } from './car.js';
import { CITIES } from './cities.js';
import { MAX_GOALS } from './goals.js';

/** Nivel no válido. "key" es la clave del texto traducido; "detail", un añadido sin traducir. */
export class LevelError extends Error {
  constructor(key, detail = '') {
    super(key + (detail && `: ${detail}`));
    this.name = 'LevelError';
    this.key = key;
    this.detail = detail;
  }
}

const need = (condition, key) => {
  if (!condition) throw new LevelError(key);
};
const isNumber = Number.isFinite;
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(isNumber);
const isPolygon = (p) => Array.isArray(p) && p.length >= 3 && p.every(isPoint);
const isLine = (l) => Array.isArray(l) && l.length === 4 && l.every(isNumber);
const isPose = (p) => Boolean(p) && isNumber(p.x) && isNumber(p.y) && isNumber(p.dir);
const isVehicle = (v) => isPose(v) && (v.tipo === undefined || Object.hasOwn(VEHICLES, v.tipo));
const isGoal = (g) => isPose(g) && g.ancho >= CAR.width && g.largo >= CAR.length;
const isListOf = (list, check) => Array.isArray(list) && list.every(check);

/** El coche del jugador y la plaza no tienen tipo: siempre son para un coche. */
function withoutType(pose) {
  const { tipo, ...rest } = pose ?? {};
  return rest;
}

/**
 * Valida un nivel y completa los campos opcionales. Los campos desconocidos se descartan, como las
 * penalizaciones que llevaban los primeros niveles: ahora son iguales para todos.
 */
export function normalizeLevel(data) {
  need(data && typeof data === 'object', 'errObject');
  need(isPolygon(data.limites), 'errLimits');
  const level = {
    nombre: String(data.nombre ?? ''),
    // Una ciudad desconocida puede venir de una versión más nueva: se juega con la de siempre
    ...(CITIES.includes(data.ciudad) && { ciudad: data.ciudad }),
    limites: data.limites,
    paredes: data.paredes ?? [],
    coches: data.coches ?? [],
    conos: data.conos ?? [],
    tiempos: data.tiempos ?? { oro: 20, plata: 30, bronce: 45 },
    inicio: withoutType(data.inicio),
    meta: withoutType(data.meta),
    lineas: data.lineas ?? [],
    // Solo se escribe si hay más de una plaza: así los demás niveles no cambian
    ...(data.plazas !== undefined && { plazas: data.plazas }),
    ...(data.enOrden === true && { enOrden: true }),
  };
  const { oro, plata, bronce } = level.tiempos;
  need([oro, plata, bronce].every(isNumber) && oro <= plata && plata <= bronce, 'errTimes');
  need(isListOf(level.paredes, isPolygon), 'errWalls');
  need(isListOf(level.coches, isVehicle), 'errCars');
  need(isListOf(level.conos, isPoint), 'errCones');
  need(isListOf(level.lineas, isLine), 'errLines');
  need(isPose(level.inicio), 'errStart');
  need(isGoal(level.meta), 'errGoal');
  if (level.plazas) {
    need(isListOf(level.plazas, isGoal) && level.plazas.length < MAX_GOALS, 'errGoals');
    level.plazas = level.plazas.map(withoutType);
  }
  if (!level.plazas?.length) {
    delete level.plazas;
    delete level.enOrden; // con una sola plaza no hay orden
  }
  return level;
}

export function parseLevel(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new LevelError('errJson', error.message);
  }
  return normalizeLevel(data);
}

/** JSON legible: un elemento de cada lista por línea. */
export function formatLevel(level) {
  const value = (v) =>
    Array.isArray(v) && v.length
      ? `[\n${v.map((item) => `    ${JSON.stringify(item)}`).join(',\n')}\n  ]`
      : JSON.stringify(v);
  const lines = Object.entries(level).map(([key, v]) => `  "${key}": ${value(v)}`);
  return `{\n${lines.join(',\n')}\n}`;
}
