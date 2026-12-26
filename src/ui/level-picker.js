import { LEVELS } from '../game/levels.js';
import { nextGoal } from '../game/score.js';
import { createGame } from '../game/simulation.js';
import { $ } from './dom.js';
import { t } from './i18n.js';
import { MEDAL_COLORS } from './palette.js';
import { drawGame } from './renderer.js';
import { storage } from './storage.js';
import { themeColors } from './theme.js';

function createCard(level, index, isCurrent, onSelect) {
  const goal = nextGoal(storage.getBest(level.nombre), level.tiempos);
  const color = MEDAL_COLORS[goal ?? 'oro'];
  const card = document.createElement('button');
  card.className = isCurrent ? 'lvl current' : 'lvl';
  card.innerHTML = `<canvas></canvas><span>${index + 1}. ${t('levelNames')[index]}</span>
<span class="mark"><i style="background:${color};border-color:${color}"></i>${
    goal ? `≤ ${level.tiempos[goal]} s` : `✓ ${t('goldDone')}`
  }</span>`;
  card.onclick = () => onSelect(index);
  return card;
}

export const isPickerOpen = () => !$('levels').hidden;
export const closePicker = () => ($('levels').hidden = true);

/** @param currentIndex nivel que se está jugando; null si no es uno de los incluidos */
export function openPicker(currentIndex, onSelect) {
  $('levels').hidden = false;
  const cards = LEVELS.map((level, i) => createCard(level, i, i === currentIndex, onSelect));
  $('grid').replaceChildren(...cards);
  // Se dibujan ya colocadas, porque el lienzo toma su tamaño en pantalla
  cards.forEach((card, i) => {
    drawGame(card.querySelector('canvas'), createGame(LEVELS[i]), themeColors());
  });
}

export function initPicker({ onClose, onCreate }) {
  $('shut').onclick = onClose;
  $('openCreator').onclick = onCreate;
}
