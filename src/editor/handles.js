/* Tiradores del elemento seleccionado: uno para girar y otro para cambiar el tamaño. Cada uno se
   coloca en el primer lado que caiga dentro del nivel, para que siempre se pueda tocar. */
import { CAR } from '../game/car.js';
import { bounds, clamp, isRect, rect, toLocal, toRadians } from '../game/geometry.js';
import { getElement } from './elements.js';

const ROTATE_GAP = 26; // píxeles entre el elemento y el tirador
const RESIZE_GAP = 12;
const TOUCH_RADIUS = 22;
const ANGLE_STEP = 15;
const SIZE_STEP = 5;
const MIN_WALL = 10;
const MIN_GOAL = { largo: CAR.length + 10, ancho: CAR.width + 10 };
const MAX_GOAL = 400;

const SIDES = [0, 180, 90, 270]; // grados respecto al morro
const CORNERS = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

const snap = (value, step) => Math.round(value / step) * step;

/** El primer candidato dentro del nivel, empezando por "preferred" (el que ya se está usando). */
function choose(level, options, preferred, pointOf) {
  const area = bounds(level.limites);
  const inArea = ([x, y]) =>
    x >= area.x && x <= area.x + area.w && y >= area.y && y <= area.y + area.h;
  const side = preferred ?? options.find((option) => inArea(pointOf(option))) ?? options[0];
  const [x, y] = pointOf(side);
  return { side, point: [clamp(x, area.x, area.x + area.w), clamp(y, area.y, area.y + area.h)] };
}

function rotateHandle(level, type, pose, unit, preferred) {
  const { largo, ancho } = type === 'meta' ? pose : { largo: CAR.length, ancho: CAR.width };
  const place = choose(level, SIDES, preferred, (side) => {
    const distance = (side % 180 ? ancho : largo) / 2 + ROTATE_GAP * unit;
    const angle = toRadians(pose.dir + side);
    return [pose.x + Math.cos(angle) * distance, pose.y + Math.sin(angle) * distance];
  });
  return { kind: 'rotate', ...place };
}

function goalResizeHandle(level, goal, unit, preferred) {
  const angle = toRadians(goal.dir);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const place = choose(level, CORNERS, preferred, ([i, j]) => {
    const u = i * (goal.largo / 2 + RESIZE_GAP * unit);
    const v = j * (goal.ancho / 2 + RESIZE_GAP * unit);
    return [goal.x + u * c - v * s, goal.y + u * s + v * c];
  });
  return { kind: 'resize', ...place };
}

function wallResizeHandle(level, wall, unit, preferred) {
  const { x, y, w, h } = bounds(wall);
  const gap = RESIZE_GAP * unit;
  const place = choose(level, CORNERS, preferred, ([i, j]) => [
    i > 0 ? x + w + gap : x - gap,
    j > 0 ? y + h + gap : y - gap,
  ]);
  return { kind: 'resize', ...place };
}

/**
 * Tiradores de la selección.
 * @param unit unidades del nivel por píxel, para que midan lo mismo en cualquier pantalla
 * @param active tirador que se está arrastrando: no cambia de lado a mitad del gesto
 */
export function handlesFor(level, selection, unit, active) {
  if (!selection) return [];
  const { type } = selection;
  const element = getElement(level, selection);
  const sideOf = (kind) => (active?.kind === kind ? active.side : undefined);
  if (type === 'conos') return [];
  if (type === 'paredes') {
    return isRect(element) ? [wallResizeHandle(level, element, unit, sideOf('resize'))] : [];
  }
  const handles = [rotateHandle(level, type, element, unit, sideOf('rotate'))];
  if (type === 'meta') handles.push(goalResizeHandle(level, element, unit, sideOf('resize')));
  return handles;
}

/** El tirador más cercano al punto, si está a su alcance. */
export function pickHandle(handles, [x, y], unit) {
  const distance = ({ point }) => Math.hypot(point[0] - x, point[1] - y);
  const near = handles.filter((handle) => distance(handle) <= TOUCH_RADIUS * unit);
  return near.sort((a, b) => distance(a) - distance(b))[0] ?? null;
}

function resizeWall(level, wall, [i, j], dx, dy) {
  const area = bounds(level.limites);
  const { x, y, w, h } = bounds(wall);
  // Se mueve un extremo; el contrario queda fijo
  const stretch = (start, size, sign, delta, min, max) =>
    sign > 0
      ? [start, Math.max(MIN_WALL, Math.min(max, snap(start + size + delta, SIZE_STEP)) - start)]
      : ((edge) => [edge, start + size - edge])(
          Math.min(start + size - MIN_WALL, Math.max(min, snap(start + delta, SIZE_STEP))),
        );
  const [left, width] = stretch(x, w, i, dx, area.x, area.x + area.w);
  const [top, height] = stretch(y, h, j, dy, area.y, area.y + area.h);
  return rect(left, top, width, height);
}

/** La meta crece por igual hacia los dos lados, para no moverse de sitio. */
function resizeGoal(goal, [i, j], dx, dy) {
  const [u, v] = toLocal([dx, dy], { x: 0, y: 0 }, toRadians(goal.dir));
  const size = (current, delta, min) =>
    clamp(snap(current + delta * 2, SIZE_STEP), min, MAX_GOAL);
  return {
    ...goal,
    largo: size(goal.largo, u * i, MIN_GOAL.largo),
    ancho: size(goal.ancho, v * j, MIN_GOAL.ancho),
  };
}

function rotateTowards(pose, side, [x, y]) {
  const degrees = (Math.atan2(y - pose.y, x - pose.x) * 180) / Math.PI + 90 - side;
  return { ...pose, dir: (snap(degrees, ANGLE_STEP) + 720) % 360 };
}

/** Elemento que resulta de arrastrar un tirador desde "from" hasta "to". */
export function applyHandle(level, type, original, handle, from, to) {
  if (handle.kind === 'rotate') return rotateTowards(original, handle.side, to);
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  return type === 'paredes'
    ? resizeWall(level, original, handle.side, dx, dy)
    : resizeGoal(original, handle.side, dx, dy);
}
