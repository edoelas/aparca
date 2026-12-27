/* Puntos del jugador: salen de sus medallas, abren niveles y se pueden copiar en un enlace. */
import { LEVELS, LEVELS_BY_CITY } from '../game/levels.js';
import {
  MAX_POINTS, decodeProgress, encodeProgress, isUnlocked, lockOf, mergeMedals, pointsInCity, pointsOf, totalPoints,
} from '../game/progress.js';
import { SHARE_URL } from '../game/level-link.js';
import { medalFor } from '../game/score.js';
import { $, setText } from './dom.js';
import { levelName, t } from './i18n.js';
import { copyText } from './share.js';
import { storage } from './storage.js';
import { showToast } from './toast.js';

/** Medallas de los récords guardados: valen también las de antes de que hubiera puntos. */
function medalsFromRecords() {
  const medals = {};
  for (const { nombre, tiempos } of LEVELS) {
    const best = storage.getBest(nombre);
    if (best) medals[nombre] = medalFor(best, tiempos);
  }
  return medals;
}

// Se guardan aparte de los récords para no perderlas si cambian los tiempos de un nivel
let medals = mergeMedals(storage.getMedals(), medalsFromRecords());

const fill = (key, values) => t(key).replace(/\{(\w+)\}/g, (_, name) => values[name]);
const titleOf = (index) => `${index + 1}. ${levelName(LEVELS[index])}`;

export const getPoints = () => totalPoints(medals);
export const getMedal = ({ nombre }) => medals[nombre] ?? null;
export const isOpen = (index) => isUnlocked(index, medals);

/** Lo que pide un nivel bloqueado, como "5 ★ en Valencia", o null si está abierto. */
export function describeLock(index) {
  const lock = lockOf(index, medals);
  if (!lock) return null;
  return lock.city ? fill('pointsInCity', { n: lock.needed, city: t('cities')[lock.city][0] }) : `${lock.needed} ★`;
}

/** Puntos conseguidos en una ciudad, de los posibles. */
export const describeCityPoints = (city, levels) =>
  fill('pointsOf', { n: pointsInCity(medals, city), total: levels.length * pointsOf('oro') });

/** Añade medallas y devuelve los puntos ganados y los niveles que se acaban de abrir. */
function addMedals(more) {
  const points = getPoints();
  const wasOpen = LEVELS.map((_, i) => isOpen(i));
  medals = mergeMedals(mergeMedals(medals, storage.getMedals()), more);
  storage.setMedals(medals);
  return { gained: getPoints() - points, opened: LEVELS.flatMap((_, i) => (isOpen(i) && !wasOpen[i] ? [i] : [])) };
}

export const winMedal = ({ nombre }, medal) => addMedals({ [nombre]: medal });

/** Lo que se ha conseguido en un nivel, o lo que falta para el siguiente. Solo lleva textos del juego. */
export function describeReward({ gained, opened }, nextIndex) {
  const lines = [];
  if (gained) lines.push(fill('pointsWon', { n: gained, total: getPoints() }));
  const newCity = LEVELS_BY_CITY.findLast(({ levels }) => opened.includes(LEVELS.indexOf(levels[0])));
  if (newCity) lines.push(fill('unlocked', { what: t('cities')[newCity.city][0] }));
  else if (opened.length === 1) lines.push(fill('unlocked', { what: titleOf(opened[0]) }));
  else if (opened.length) lines.push(fill('unlockedMany', { n: opened.length }));
  else if (!isOpen(nextIndex)) lines.push(fill('opensWith', { what: titleOf(nextIndex), needed: describeLock(nextIndex) }));
  return lines;
}

export const explainLock = (index) =>
  showToast(fill('needPoints', { needed: describeLock(index), points: lockOf(index, medals).points }));

/** Recupera el progreso de un enlace, sin perder el que ya hubiera. */
export function restoreProgress(code) {
  const restored = decodeProgress(code);
  if (restored) addMedals(restored);
  showToast(restored ? fill('progressRestored', { n: getPoints() }) : t('errProgress'));
}

const copyProgress = () =>
  copyText(`${SHARE_URL}#${encodeProgress(medals)}`, fill('progressCopied', { n: getPoints() }));

export function renderPoints() {
  setText($('pointsCount'), getPoints());
  setText($('progressCount'), fill('pointsOf', { n: getPoints(), total: MAX_POINTS }));
}

export function initProgress() {
  storage.setMedals(medals);
  $('points').onclick = copyProgress;
  $('copyProgress').onclick = copyProgress;
}
