/* Lista de niveles: los propios, si hay, y los del juego. */
import { LEVELS_BY_CITY } from '../game/levels.js';
import { nextGoal } from '../game/score.js';
import { createGame } from '../game/simulation.js';
import { $ } from './dom.js';
import { t } from './i18n.js';
import { MEDAL_COLORS } from './palette.js';
import { drawGame } from './renderer.js';
import { library, storage } from './storage.js';
import { themeColors } from './theme.js';

const CONFIRM_MS = 3000;

function createElement(tag, className, ...children) {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...children);
  return element;
}

/** Dibujo, nombre y próxima medalla. El nombre puede venir de un enlace: va siempre como texto. */
function describe(level, name, best) {
  const goal = nextGoal(best, level.tiempos);
  const disc = createElement('i', '');
  disc.style.background = disc.style.borderColor = MEDAL_COLORS[goal ?? 'oro'];
  const target = goal ? `≤ ${level.tiempos[goal]} s` : `✓ ${t('goldDone')}`;
  return [
    createElement('canvas', ''),
    createElement('span', 'name', name),
    createElement('span', 'mark', disc, target),
  ];
}

function createIconButton(icon, label, onClick) {
  const button = createElement('button', '');
  button.innerHTML = `<svg class="icon" aria-hidden="true"><use href="styles/icons.svg#${icon}" /></svg>`;
  button.title = t(label);
  button.setAttribute('aria-label', t(label));
  button.onclick = onClick;
  return button;
}

/** Hay que pulsarlo dos veces, porque borrar un nivel no se puede deshacer. */
function createDeleteButton(onDelete) {
  const button = createIconButton('trash', 'erase', () => {
    if (button.classList.contains('danger')) {
      onDelete();
      return;
    }
    const icon = button.firstChild;
    button.classList.add('danger');
    button.replaceChildren(t('confirmDelete'));
    setTimeout(() => {
      button.classList.remove('danger');
      button.replaceChildren(icon);
    }, CONFIRM_MS);
  });
  return button;
}

/** Los lienzos toman su tamaño en pantalla, así que se dibujan ya colocados. */
function showCards(container, cards, levels, children = cards) {
  container.replaceChildren(...children);
  cards.forEach((card, i) => {
    drawGame(card.querySelector('canvas'), createGame(levels[i]), themeColors());
  });
}

export const isPickerOpen = () => !$('levels').hidden;
export const closePicker = () => ($('levels').hidden = true);

/**
 * onSelect recibe la posición de un nivel del juego; onSelectOwn, onEdit y onDelete, el id de uno propio.
 */
export function initPicker({ onSelect, onSelectOwn, onEdit, onDelete, onClose, onCreate }) {
  $('shut').onclick = onClose;
  $('openCreator').onclick = onCreate;

  function showOwn(currentId) {
    const entries = library.list();
    $('own').hidden = !entries.length;
    const cards = entries.map(({ id, level, best }) => {
      const open = createElement('button', 'open', ...describe(level, level.nombre || t('custom'), best));
      open.onclick = () => onSelectOwn(id);
      const edit = createIconButton('draw', 'editLevel', () => onEdit(id));
      const remove = createDeleteButton(() => {
        onDelete(id);
        showOwn(currentId);
      });
      const actions = createElement('div', 'actions', edit, remove);
      return createElement('div', id === currentId ? 'lvl current' : 'lvl', open, actions);
    });
    showCards($('ownGrid'), cards, entries.map(({ level }) => level));
  }

  /** Abre la lista marcando el nivel que se está jugando: del juego (index) o propio (id). */
  return function openPicker({ index, id }) {
    $('levels').hidden = false;
    showOwn(id);
    const [cards, shown, children] = [[], [], []];
    for (const { city, levels } of LEVELS_BY_CITY) {
      const [name, about] = t('cities')[city];
      children.push(createElement('h3', 'city', name, createElement('span', '', about)));
      for (const level of levels) {
        const i = cards.length;
        const title = `${i + 1}. ${t('levelNames')[i]}`;
        const content = describe(level, title, storage.getBest(level.nombre));
        const card = createElement('button', i === index ? 'lvl current' : 'lvl', ...content);
        card.onclick = () => onSelect(i);
        cards.push(card);
        shown.push(level);
        children.push(card);
      }
    }
    showCards($('grid'), cards, shown, children);
  };
}
