/* Lista de niveles: los propios, si hay, y los del juego. */
import { LEVELS_BY_CITY } from '../game/levels.js';
import { nextMedal } from '../game/progress.js';
import { nextGoal } from '../game/score.js';
import { createGame } from '../game/simulation.js';
import { $ } from './dom.js';
import { levelName, ownName, t } from './i18n.js';
import { hasMotion } from './motion.js';
import { MEDAL_COLORS } from './palette.js';
import { drawGame } from './renderer.js';
import {
  describeCityPoints, describeLock, explainLock, getMedal, isOpen, renderPoints,
} from './progress.js';
import { library } from './storage.js';
import { themeColors } from './theme.js';

const CONFIRM_MS = 3000;

function createElement(tag, className, ...children) {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...children);
  return element;
}

const createIcon = (icon) => {
  const holder = document.createElement('template');
  holder.innerHTML = `<svg class="icon" aria-hidden="true"><use href="styles/icons.svg#${icon}" /></svg>`;
  return holder.content.firstChild;
};

/** Candado con los puntos que hacen falta. */
const createLock = (index) => createElement('span', 'mark', createIcon('lock'), describeLock(index));

/** Dibujo, nombre y próxima medalla (null si no queda ninguna). El nombre puede venir de un enlace: va siempre como texto. */
function describe(level, name, goal) {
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
  button.append(createIcon(icon));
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

export const isPickerOpen = () => !$('levels').hidden;
export const closePicker = () => ($('levels').hidden = true);

/**
 * onSelect recibe la posición de un nivel del juego; onSelectOwn, onEdit y onDelete, el id de uno propio.
 * drawCity pinta el fondo de una ciudad en el lienzo que recibe, o lo deja vacío.
 */
export function initPicker({ drawCity, onSelect, onSelectOwn, onEdit, onDelete, onClose, onCreate }) {
  $('shut').onclick = onClose;
  $('openCreator').onclick = onCreate;

  // Los dibujos toman su tamaño en pantalla. Cada uno se hace cuando su elemento está a punto de verse
  const drawings = new Map();
  const observer = new IntersectionObserver(
    (changes) => {
      for (const { target, isIntersecting } of changes) {
        // El aviso puede llegar con la lista ya cerrada, y entonces no hay tamaño que tomar
        if (!isIntersecting || !target.clientWidth) continue;
        drawings.get(target)?.();
        observer.unobserve(target);
      }
    },
    { root: $('lists'), rootMargin: '300px 0px' },
  );
  function drawWhenSeen(element, draw) {
    drawings.set(element, draw);
    observer.observe(element);
  }
  const drawCard = (card, level) =>
    drawWhenSeen(card, () => drawGame(card.querySelector('canvas'), createGame(level), themeColors()));
  function forgetDrawings(container) {
    for (const element of drawings.keys()) {
      if (!container.contains(element)) continue;
      observer.unobserve(element);
      drawings.delete(element);
    }
  }
  addEventListener('resize', () => {
    if (isPickerOpen()) for (const element of drawings.keys()) observer.observe(element);
  });

  function showOwn(currentId) {
    const entries = library.list();
    $('own').hidden = !entries.length;
    const cards = entries.map(({ id, level, best }) => {
      const open = createElement('button', 'open', ...describe(level, ownName(level, id), nextGoal(best, level.tiempos)));
      open.onclick = () => onSelectOwn(id);
      const edit = createIconButton('draw', 'editLevel', () => onEdit(id));
      edit.append(createElement('span', '', t('editLevel')));
      const remove = createDeleteButton(() => {
        onDelete(id);
        showOwn(currentId);
      });
      const actions = createElement('div', 'actions', edit, remove);
      return createElement('div', id === currentId ? 'lvl current' : 'lvl', open, actions);
    });
    forgetDrawings($('ownGrid'));
    $('ownGrid').replaceChildren(...cards);
    cards.forEach((card, i) => drawCard(card, entries[i].level));
  }

  /** Caja con los niveles de una ciudad, sobre su fondo. */
  function createCity(city, levels, cards, points) {
    const [name, about] = t('cities')[city];
    const label = createElement('h3', 'label', name, createElement('span', '', about), points);
    const backdrop = createElement('canvas', 'backdrop');
    const banner = createElement('div', 'banner', label);
    const grid = createElement('div', 'grid', ...cards);
    const box = createElement('section', 'city', backdrop, banner, grid);
    drawWhenSeen(box, () => {
      // Va tan suave que no hace falta más resolución
      backdrop.width = box.clientWidth;
      backdrop.height = box.clientHeight;
      drawCity(backdrop, city);
    });
    cards.forEach((card, i) => drawCard(card, levels[i]));
    return box;
  }

  /** Botón que lleva a una ciudad. En pantallas estrechas solo caben sus tres primeras letras. */
  function createCityLink(city, box) {
    const [name] = t('cities')[city];
    const button = createElement(
      'button', '', createElement('span', 'short', name.slice(0, 3)), createElement('span', 'full', name),
    );
    button.setAttribute('aria-label', name);
    button.title = name;
    button.onclick = () => box.scrollIntoView({ block: 'start', behavior: hasMotion() ? 'smooth' : 'auto' });
    return button;
  }

  /** Abre la lista por el nivel que se está jugando: del juego (index) o propio (id). */
  return function openPicker({ index, id }) {
    $('levels').hidden = false;
    renderPoints();
    showOwn(id);
    forgetDrawings($('cities'));
    let next = 0;
    const boxes = LEVELS_BY_CITY.map(({ city, levels }) => {
      const cards = levels.map((level) => {
        const i = next++;
        const title = `${i + 1}. ${levelName(level)}`;
        const content = describe(level, title, nextMedal(getMedal(level)));
        const card = createElement('button', i === index ? 'lvl current' : 'lvl', ...content);
        card.onclick = () => (isOpen(i) ? onSelect(i) : explainLock(i));
        if (!isOpen(i)) {
          card.classList.add('locked');
          card.setAttribute('aria-disabled', 'true');
          card.lastChild.replaceWith(createLock(i));
        }
        return card;
      });
      const isLocked = cards.every((card) => card.classList.contains('locked'));
      const points = isLocked
        ? createLock(next - levels.length)
        : createElement('span', 'mark', describeCityPoints(city, levels));
      return createCity(city, levels, cards, points);
    });
    $('cities').replaceChildren(...boxes);
    $('cityNav').replaceChildren(...LEVELS_BY_CITY.map(({ city }, i) => createCityLink(city, boxes[i])));
    $('lists').scrollTop = 0;
    $('lists').querySelector('.current')?.scrollIntoView({ block: 'center' });
  };
}
