/* Puntos por medalla, qué niveles abren y el código con el que se recuperan en otro navegador. */
import { LEVELS, LEVELS_BY_CITY } from './levels.js';
import { MEDALS } from './score.js';
import codeOrder from './progress-order.json' with { type: 'json' };

const PREFIX = 'p1-';
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const CHECK = 61n; // el primer carácter detecta códigos mal copiados

// Lo que hace falta para seguir, en tanto por ciento para no arrastrar decimales
const LEVEL_RATE = 170; // 1,7 puntos por cada nivel anterior de la misma ciudad
const CITY_RATE = 65; // el 65 % de los puntos posibles en los niveles anteriores

/** Bronce, 1; plata, 2; oro, 3; sin medalla, 0. */
export const pointsOf = (medal) => (MEDALS.includes(medal) ? MEDALS.length - MEDALS.indexOf(medal) : 0);
const medalWith = (points) => MEDALS[MEDALS.length - points] ?? null;
export const MAX_POINTS = LEVELS.length * MEDALS.length;

const levelPoints = (previous) => Math.floor((previous * LEVEL_RATE) / 100);
const cityPoints = (previous) => Math.floor((previous * MEDALS.length * CITY_RATE) / 100);

/** Lo que pide cada nivel del juego, por su posición: puntos en total y puntos en su propia ciudad. */
export const REQUIRED = LEVELS_BY_CITY.flatMap(({ city, levels }) => {
  const total = cityPoints(LEVELS.indexOf(levels[0]));
  return levels.map((_, i) => ({ city, total, inCity: levelPoints(i) }));
});

/* Las medallas conseguidas son un objeto { nombre del nivel: medalla }. */

export const totalPoints = (medals, levels = LEVELS) =>
  levels.reduce((sum, { nombre }) => sum + pointsOf(medals[nombre]), 0);

export const pointsInCity = (medals, city) =>
  totalPoints(medals, LEVELS_BY_CITY.find((group) => group.city === city).levels);

/**
 * Por qué está bloqueado un nivel, o null si está abierto: los puntos que pide y los que se tienen. Son del total
 * del juego o, si "city" no es null, solo de esa ciudad.
 * Un nivel ya superado con medalla no se vuelve a bloquear, aunque cambien los puntos que pide.
 */
export function lockOf(index, medals) {
  if (pointsOf(medals[LEVELS[index].nombre])) return null;
  const { city, total, inCity } = REQUIRED[index];
  const points = totalPoints(medals);
  if (points < total) return { needed: total, points, city: null };
  const earned = pointsInCity(medals, city);
  return earned < inCity ? { needed: inCity, points: earned, city } : null;
}

export const isUnlocked = (index, medals) => !lockOf(index, medals);

/** La medalla que falta por conseguir después de esta; null si ya es la de oro. */
export const nextMedal = (medal) => medalWith(pointsOf(medal) + 1);

/** Junta dos grupos de medallas y se queda con la mejor de cada nivel. Ignora lo que no sea una medalla. */
export function mergeMedals(a, b) {
  const merged = {};
  for (const [name, medal] of [...Object.entries(a ?? {}), ...Object.entries(b ?? {})]) {
    if (pointsOf(medal) > pointsOf(merged[name])) merged[name] = medal;
  }
  return merged;
}

export const isProgressCode = (code) => code.startsWith(PREFIX);

/** p1-<datos>: dos bits por nivel, en el orden de progress-order.json, escritos en base 62. */
export function encodeProgress(medals) {
  let number = 0n;
  codeOrder.forEach((name, i) => (number |= BigInt(pointsOf(medals[name])) << BigInt(2 * i)));
  let digits = '';
  for (let rest = number; rest; rest /= 62n) digits = ALPHABET[Number(rest % 62n)] + digits;
  return PREFIX + ALPHABET[Number(number % CHECK)] + digits;
}

/** Medallas de un código, o null si está dañado. */
export function decodeProgress(code) {
  if (!/^p1-[0-9A-Za-z]{1,200}$/.test(code)) return null;
  const [check, ...digits] = code.slice(PREFIX.length);
  const number = digits.reduce((sum, char) => sum * 62n + BigInt(ALPHABET.indexOf(char)), 0n);
  if (BigInt(ALPHABET.indexOf(check)) !== number % CHECK) return null;
  const medals = {};
  codeOrder.forEach((name, i) => {
    const medal = medalWith(Number((number >> BigInt(2 * i)) & 3n));
    if (medal) medals[name] = medal;
  });
  return medals;
}
