/* Lista de niveles: los propios, si hay, y los del juego. */
import { CITIES } from '../game/cities.js';
import { LEVEL_GROUPS } from '../game/levels.js';
import { nextGoal } from '../game/score.js';
import { createGame } from '../game/simulation.js';
import { $ } from './dom.js';
import { groupText, levelName, t } from './i18n.js';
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
    forgetDrawings($('ownGrid'));
    $('ownGrid').replaceChildren(...cards);
    cards.forEach((card, i) => drawCard(card, entries[i].level));
  }

  /** Caja con los niveles de un grupo. Los de una ciudad van sobre su fondo. */
  function createGroup(id, levels, cards) {
    const [name, about] = groupText(id);
    const label = createElement('h3', 'label', name, createElement('span', '', about));
    const backdrop = createElement('canvas', 'backdrop');
    const banner = createElement('div', 'banner', label);
    const grid = createElement('div', 'grid', ...cards);
    const isCity = CITIES.includes(id);
    const box = createElement('section', isCity ? 'city' : 'city plain', ...(isCity ? [backdrop] : []), banner, grid);
    if (isCity) drawWhenSeen(box, () => {
      // Va tan suave que no hace falta más resolución
      backdrop.width = box.clientWidth;
      backdrop.height = box.clientHeight;
      drawCity(backdrop, id);
    });
    cards.forEach((card, i) => drawCard(card, levels[i]));
    return box;
  }

  /** Botón que lleva a un grupo. En pantallas estrechas solo caben sus tres primeras letras. */
  function createGroupLink(id, box) {
    const [name] = groupText(id);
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
    showOwn(id);
    forgetDrawings($('cities'));
    let next = 0;
    const boxes = LEVEL_GROUPS.map(({ id: group, levels }) => {
      const cards = levels.map((level) => {
        const i = next++;
        const title = `${i + 1}. ${levelName(level)}`;
        const content = describe(level, title, storage.getBest(level.nombre));
        const card = createElement('button', i === index ? 'lvl current' : 'lvl', ...content);
        card.onclick = () => onSelect(i);
        return card;
      });
      return createGroup(group, levels, cards);
    });
    $('cities').replaceChildren(...boxes);
    $('cityNav').replaceChildren(...LEVEL_GROUPS.map(({ id: group }, i) => createGroupLink(group, boxes[i])));
    $('lists').scrollTop = 0;
    $('lists').querySelector('.current')?.scrollIntoView({ block: 'center' });
  };
}
