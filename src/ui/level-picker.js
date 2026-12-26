/* Lista de niveles: los propios, si hay, y los del juego. */
import { LEVELS_BY_CITY } from '../game/levels.js';
import { nextGoal } from '../game/score.js';
import { createGame } from '../game/simulation.js';
import { $ } from './dom.js';
import { t } from './i18n.js';
import { hasMotion } from './motion.js';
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

/** Los lienzos toman su tamaño en pantalla, así que solo se dibujan ya colocados. */
function drawCards(cards, levels) {
  cards.forEach((card, i) => {
    drawGame(card.querySelector('canvas'), createGame(levels[i]), themeColors());
  });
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

  // Cada ciudad se dibuja al desplegarla y cuando cambia de tamaño
  const drawings = new WeakMap();
  const observer = new ResizeObserver((changes) => {
    for (const { target } of changes) if (target.clientWidth && target.open) drawings.get(target)();
  });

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
    $('ownGrid').replaceChildren(...cards);
    drawCards(cards, entries.map(({ level }) => level));
  }

  /** Caja desplegable con los niveles de una ciudad, sobre su fondo. */
  function createCity(city, levels, cards) {
    const [name, about] = t('cities')[city];
    const label = createElement('span', 'label', createElement('b', '', name), createElement('span', '', about));
    const backdrop = createElement('canvas', 'backdrop');
    const box = createElement(
      'details', 'city', backdrop, createElement('summary', '', label), createElement('div', 'grid', ...cards),
    );
    drawings.set(box, () => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      backdrop.width = box.clientWidth * ratio;
      backdrop.height = box.clientHeight * ratio;
      drawCity(backdrop, city, ratio);
      drawCards(cards, levels);
    });
    return box;
  }

  /** Botón que lleva a una ciudad y la despliega. En pantallas estrechas solo caben sus tres primeras letras. */
  function createCityLink(city, box) {
    const [name] = t('cities')[city];
    const button = createElement(
      'button', '', createElement('span', 'short', name.slice(0, 3)), createElement('span', 'full', name),
    );
    button.setAttribute('aria-label', name);
    button.title = name;
    button.onclick = () => {
      box.open = true;
      box.scrollIntoView({ block: 'start', behavior: hasMotion() ? 'smooth' : 'auto' });
    };
    return button;
  }

  /**
   * Abre la lista marcando el nivel que se está jugando: del juego (index) o propio (id).
   * @param city la que aparece desplegada
   */
  return function openPicker({ index, id, city: openCity }) {
    $('levels').hidden = false;
    showOwn(id);
    let next = 0;
    const boxes = LEVELS_BY_CITY.map(({ city, levels }) => {
      const cards = levels.map((level) => {
        const i = next++;
        const title = `${i + 1}. ${t('levelNames')[i]}`;
        const content = describe(level, title, storage.getBest(level.nombre));
        const card = createElement('button', i === index ? 'lvl current' : 'lvl', ...content);
        card.onclick = () => onSelect(i);
        return card;
      });
      const box = createCity(city, levels, cards);
      box.open = city === openCity;
      return box;
    });
    observer.disconnect();
    $('cities').replaceChildren(...boxes);
    $('cityNav').replaceChildren(...LEVELS_BY_CITY.map(({ city }, i) => createCityLink(city, boxes[i])));
    for (const box of boxes) observer.observe(box);
  };
}
