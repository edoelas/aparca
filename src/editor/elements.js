/* Operaciones sobre los elementos de un nivel. Un elemento se identifica con { type, index? }, donde
   "type" es su clave en el nivel: coches, conos, paredes, plazas, inicio o meta. */
import { parkedOutline, sizeOf } from '../game/car.js';
import { goalOutline, goalsOf } from '../game/goals.js';
import {
  bounds, clamp, corners, isInside, polygonsTouch, rect, toRadians,
} from '../game/geometry.js';
import { CONE_RADIUS } from '../game/simulation.js';

const SPOT_STEP = 20; // separación entre los huecos que se prueban
const SPOT_GAP = 4; // aire mínimo alrededor de un elemento nuevo

/** Lo que se puede añadir, duplicar y borrar. */
export const NEW_ELEMENTS = {
  coches: () => ({ x: 0, y: 0, dir: 0 }),
  conos: () => [0, 0],
  paredes: () => rect(-50, -10, 100, 20),
  plazas: () => ({ x: 0, y: 0, dir: 0, ancho: 60, largo: 104 }),
};

/** La plaza de siempre o una de las añadidas. */
export const isGoalType = (type) => type === 'meta' || type === 'plazas';

export const getElement = (level, { type, index }) =>
  index === undefined ? level[type] : level[type][index];

export function setElement(level, { type, index }, element) {
  if (index === undefined) level[type] = element;
  else level[type][index] = element;
}

export function centerOf(type, element) {
  if (type === 'conos') return element;
  if (type !== 'paredes') return [element.x, element.y];
  const { x, y, w, h } = bounds(element);
  return [x + w / 2, y + h / 2];
}

export function moveBy(type, element, dx, dy) {
  if (type === 'conos') return [element[0] + dx, element[1] + dy];
  if (type === 'paredes') return element.map(([x, y]) => [x + dx, y + dy]);
  return { ...element, x: element.x + dx, y: element.y + dy };
}

/** Devuelve el elemento dentro de los límites: las paredes enteras; lo demás, su centro. */
export function keepInside(level, type, element) {
  const area = bounds(level.limites);
  const [cx, cy] = centerOf(type, element);
  const { w, h } = type === 'paredes' ? bounds(element) : { w: 0, h: 0 };
  // Una pared más grande que el nivel se queda centrada
  const fit = (center, start, length, size) =>
    size > length ? start + length / 2 : clamp(center, start + size / 2, start + length - size / 2);
  return moveBy(type, element, fit(cx, area.x, area.w, w) - cx, fit(cy, area.y, area.h, h) - cy);
}

/** Rectángulo que ocupa un elemento, con algo de aire. */
function footprint(type, element, gap = 0) {
  if (type === 'paredes') {
    const { x, y, w, h } = bounds(element);
    return rect(x - gap, y - gap, w + gap * 2, h + gap * 2);
  }
  if (type === 'conos') {
    const size = (CONE_RADIUS + gap) * 2;
    return rect(element[0] - size / 2, element[1] - size / 2, size, size);
  }
  const angle = toRadians(element.dir);
  const { largo, ancho } = dimensionsOf(type, element);
  return corners(element.x, element.y, angle, largo + gap * 2, ancho + gap * 2);
}

/** Largo y ancho de la plaza o de un vehículo. */
export function dimensionsOf(type, pose) {
  if (isGoalType(type)) return { largo: pose.largo, ancho: pose.ancho };
  const { length, width } = sizeOf(pose);
  return { largo: length, ancho: width };
}

/** Coloca un elemento en el hueco libre más cercano a un punto, o en el propio punto si no hay. */
export function placeInFreeSpot(level, type, element, [nearX, nearY]) {
  const [cx, cy] = centerOf(type, element);
  const at = (x, y) => moveBy(type, element, x - cx, y - cy);
  const occupied = [
    ...level.coches.map((car) => footprint('coches', car)),
    ...level.conos.map((cone) => footprint('conos', cone)),
    ...level.paredes,
    footprint('inicio', level.inicio),
    ...goalsOf(level).map(goalOutline),
  ];
  const isFree = (candidate) => {
    const shape = footprint(type, candidate, SPOT_GAP);
    return (
      shape.every((p) => isInside(p, level.limites)) &&
      !occupied.some((other) => polygonsTouch(shape, other))
    );
  };

  const area = bounds(level.limites);
  const reach = Math.ceil(Math.max(area.w, area.h) / SPOT_STEP);
  const offsets = [];
  for (let i = -reach; i <= reach; i++) {
    for (let j = -reach; j <= reach; j++) offsets.push([i, j]);
  }
  // Del más cercano al más lejano y, a igual distancia, primero hacia la derecha
  offsets.sort((a, b) => Math.hypot(...a) - Math.hypot(...b) || b[0] - a[0]);
  for (const [i, j] of offsets) {
    const candidate = at(nearX + i * SPOT_STEP, nearY + j * SPOT_STEP);
    if (isFree(candidate)) return candidate;
  }
  return at(nearX, nearY);
}

/** Elementos "plaza" bajo un punto, por orden de la lista. */
export const goalsAt = (level, point) =>
  goalsOf(level).flatMap((goal, i) => (isInside(point, goalOutline(goal)) ? [goalAt(i)] : []));

/** La plaza que ocupa ese lugar en la lista, contando "meta" como la primera. */
export const goalAt = (i) => (i ? { type: 'plazas', index: i - 1 } : { type: 'meta' });

/** Elemento bajo un punto, de arriba abajo. "margin" facilita acertar en los conos. */
export function pickElement(level, point, margin = 9) {
  const inCar = (pose) => isInside(point, parkedOutline(pose, 3));
  const onCone = ([x, y]) => Math.hypot(point[0] - x, point[1] - y) < CONE_RADIUS + margin;
  const last = (type, check) => {
    const index = (level[type] ?? []).findLastIndex(check);
    return index < 0 ? null : { type, index };
  };
  return (
    last('conos', onCone) ??
    (inCar(level.inicio) ? { type: 'inicio' } : null) ??
    last('coches', inCar) ??
    last('plazas', (goal) => isInside(point, goalOutline(goal))) ??
    (isInside(point, goalOutline(level.meta)) ? { type: 'meta' } : null) ??
    last('paredes', (wall) => isInside(point, wall))
  );
}
