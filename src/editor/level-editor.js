/* Edición de un nivel con el puntero, sin depender de la pantalla: recibe puntos del nivel. */
import { parkedOutline } from '../game/car.js';
import { bounds, clamp, corners, isInside, isRect, rect, toRadians } from '../game/geometry.js';
import { normalizeLevel } from '../game/level.js';
import { CONE_RADIUS } from '../game/simulation.js';
import { History } from './history.js';

export const TOOLS = ['move', 'car', 'cone', 'wall', 'erase'];

const GRID = 5;
const MIN_WALL = 10;
const MIN_SIZE = 120;
const MAX_SIZE = 1000;

const snap = (value) => Math.round(value / GRID) * GRID;

export const blankLevel = () =>
  normalizeLevel({
    limites: rect(0, 0, 320, 480),
    inicio: { x: 160, y: 400, dir: 0 },
    meta: { x: 160, y: 80, dir: 0, ancho: 60, largo: 104 },
  });

/** Elemento bajo un punto, de arriba abajo: { type, index? }, donde "type" es su clave del nivel. */
export function pickElement(level, point) {
  const inCar = (pose) => isInside(point, parkedOutline(pose, 3));
  const onCone = ([x, y]) => Math.hypot(point[0] - x, point[1] - y) < CONE_RADIUS + 9;
  const last = (type, check) => {
    const index = level[type].findLastIndex(check);
    return index < 0 ? null : { type, index };
  };
  const { meta } = level;
  const goal = corners(meta.x, meta.y, toRadians(meta.dir), meta.largo, meta.ancho);
  return (
    last('conos', onCone) ??
    (inCar(level.inicio) ? { type: 'inicio' } : null) ??
    last('coches', inCar) ??
    (isInside(point, goal) ? { type: 'meta' } : null) ??
    last('paredes', (wall) => isInside(point, wall))
  );
}

export class LevelEditor {
  #drag = null;
  #history;
  #onChange;

  constructor(level = blankLevel(), onChange = () => {}) {
    this.level = level;
    this.tool = 'move';
    this.selection = null;
    this.#onChange = onChange;
    this.#history = new History(level);
  }

  get isDragging() {
    return this.#drag !== null;
  }

  /** Pared que se está dibujando, aún sin añadir al nivel. */
  get pendingWall() {
    return this.#drag?.wall ?? null;
  }

  /** Posición del elemento seleccionado si se puede girar (coches, salida y meta). */
  get selectedPose() {
    const { type, index } = this.selection ?? {};
    if (type === 'coches') return this.level.coches[index];
    return type === 'inicio' || type === 'meta' ? this.level[type] : null;
  }

  /** Las medidas solo se pueden cambiar si el nivel es rectangular. */
  get resizable() {
    return isRect(this.level.limites);
  }

  setTool(tool) {
    this.tool = tool;
    this.selection = null;
  }

  get canUndo() {
    return this.#history.canUndo;
  }

  get canRedo() {
    return this.#history.canRedo;
  }

  undo() {
    this.#restore(this.#history.undo());
  }

  redo() {
    this.#restore(this.#history.redo());
  }

  /** Cambia el nivel entero. "key" agrupa cambios seguidos en un solo paso de deshacer. */
  replace(level, key) {
    this.level = level;
    this.selection = null;
    this.#drag = null;
    this.#commit(key);
  }

  press(rawPoint) {
    const point = this.#toGrid(rawPoint);
    switch (this.tool) {
      case 'wall':
        this.selection = null;
        this.#drag = { from: point, wall: null };
        return;
      case 'erase':
        this.#erase(point);
        return;
      case 'car':
        this.#add('coches', { x: point[0], y: point[1], dir: 0 });
        break;
      case 'cone':
        this.#add('conos', point);
        break;
      default:
        this.selection = pickElement(this.level, point);
    }
    this.#drag = this.selection && { from: point, original: structuredClone(this.#selected) };
  }

  drag(rawPoint) {
    if (!this.#drag) return;
    const [x, y] = this.#toGrid(rawPoint);
    const { from, original } = this.#drag;
    if (this.tool === 'wall') {
      const [left, top] = [Math.min(from[0], x), Math.min(from[1], y)];
      this.#drag.wall = rect(left, top, Math.abs(x - from[0]), Math.abs(y - from[1]));
      return;
    }
    const [dx, dy] = [x - from[0], y - from[1]];
    const { type, index } = this.selection;
    if (type === 'paredes') {
      this.level.paredes[index] = original.map(([px, py]) => [px + dx, py + dy]);
    } else if (type === 'conos') {
      this.level.conos[index] = [original[0] + dx, original[1] + dy];
    } else {
      Object.assign(this.selectedPose, { x: original.x + dx, y: original.y + dy });
    }
  }

  release() {
    if (!this.#drag) return;
    const { wall } = this.#drag;
    this.#drag = null;
    if (wall) {
      const { w, h } = bounds(wall);
      if (w >= MIN_WALL && h >= MIN_WALL) this.#add('paredes', wall);
    }
    this.#commit();
  }

  rotate(degrees) {
    const pose = this.selectedPose;
    if (!pose) return;
    pose.dir = (pose.dir + degrees + 360) % 360;
    this.#commit();
  }

  toggleOneWay() {
    this.level.meta.unSentido = !this.level.meta.unSentido;
    this.#commit();
  }

  rename(name) {
    this.level.nombre = name;
    this.#commit('nombre');
  }

  /** Un valor vacío o no numérico conserva la medida actual. */
  resize(width, height) {
    const { x, y, w, h } = bounds(this.level.limites);
    const size = (value, current) => clamp(Number(value) || current, MIN_SIZE, MAX_SIZE);
    this.level.limites = rect(x, y, size(width, w), size(height, h));
    this.#commit();
  }

  /** Ordena los tiempos, para que el oro sea siempre el más exigente. */
  setTimes(times) {
    const [oro, plata, bronce] = times
      .map((time) => Math.max(1, Number(time) || 1))
      .sort((a, b) => a - b);
    this.level.tiempos = { oro, plata, bronce };
    this.#commit();
  }

  #commit(key) {
    if (this.#history.record(this.level, key)) this.#onChange();
  }

  #restore(level) {
    this.level = level;
    this.selection = null;
    this.#drag = null;
    this.#onChange();
  }

  get #selected() {
    const { type, index } = this.selection;
    return index === undefined ? this.level[type] : this.level[type][index];
  }

  #add(type, element) {
    this.level[type].push(element);
    this.selection = { type, index: this.level[type].length - 1 };
  }

  #erase(point) {
    const hit = pickElement(this.level, point);
    if (hit?.index === undefined) return; // la salida y la meta no se pueden borrar
    this.level[hit.type].splice(hit.index, 1);
    this.selection = null;
    this.#commit();
  }

  #toGrid([px, py]) {
    const { x, y, w, h } = bounds(this.level.limites);
    return [snap(clamp(px, x, x + w)), snap(clamp(py, y, y + h))];
  }
}
