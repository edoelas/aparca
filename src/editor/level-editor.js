/* Edición de un nivel, sin depender de la pantalla: recibe puntos en coordenadas del nivel.
   No hay modos: tocar selecciona, arrastrar mueve y los botones añaden. */
import { DEFAULT_CITY } from '../game/cities.js';
import { bounds, clamp, isRect, rect } from '../game/geometry.js';
import { MAX_GOALS, goalsOf } from '../game/goals.js';
import { normalizeLevel } from '../game/level.js';
import {
  NEW_ELEMENTS, centerOf, getElement, goalAt, goalsAt, isGoalType, keepInside, moveBy, pickElement, placeInFreeSpot, setElement,
} from './elements.js';
import { applyHandle, handlesFor, pickHandle } from './handles.js';
import { History } from './history.js';

const GRID = 5;
const DRAG_THRESHOLD = 4; // píxeles: menos que esto es un toque, no un arrastre
const MIN_SIZE = 120;
const MAX_SIZE = 1000;

const snap = (value) => Math.round(value / GRID) * GRID;

export const blankLevel = () =>
  normalizeLevel({
    limites: rect(0, 0, 320, 480),
    inicio: { x: 160, y: 400, dir: 0 },
    meta: { x: 160, y: 80, dir: 0, ancho: 60, largo: 104 },
  });

export class LevelEditor {
  /** Unidades del nivel que mide un píxel de pantalla. La actualiza quien dibuja. */
  unit = 1;
  selection = null;
  #drag = null;
  #history;
  #onChange;

  constructor(level = blankLevel(), onChange = () => {}) {
    this.level = level;
    this.#onChange = onChange;
    this.#history = new History(level);
  }

  get isDragging() {
    return this.#drag !== null;
  }

  /** Posición del elemento seleccionado si se puede girar (coches, salida y plazas). */
  get selectedPose() {
    const type = this.selection?.type;
    return ['coches', 'inicio', 'meta', 'plazas'].includes(type)
      ? getElement(this.level, this.selection)
      : null;
  }

  /** Tiradores para girar o cambiar el tamaño de la selección. */
  get handles() {
    return handlesFor(this.level, this.selection, this.unit, this.#drag?.handle);
  }

  /** La salida y la meta son únicas: ni se borran ni se duplican. */
  get canRemove() {
    return this.selection?.index !== undefined;
  }

  /** Las medidas solo se pueden cambiar si el nivel es rectangular. */
  get resizable() {
    return isRect(this.level.limites);
  }

  /* ---------- Historial ---------- */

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

  /** Empieza a editar otro nivel, con el historial vacío. */
  open(level) {
    this.level = level;
    this.deselect();
    this.#history = new History(level);
    this.#onChange();
  }

  /** Cambia el nivel entero. "key" agrupa cambios seguidos en un solo paso de deshacer. */
  replace(level, key) {
    this.level = level;
    this.deselect();
    this.#commit(key);
  }

  /* ---------- Puntero ---------- */

  press(point) {
    const handle = pickHandle(this.handles, point, this.unit);
    let picked = handle ? this.selection : pickElement(this.level, point, Math.max(9, 14 * this.unit));
    // Con varias plazas en el mismo sitio, se arrastra la que ya está elegida y un toque pasa a la siguiente
    let next = null;
    if (!handle && isGoalType(picked?.type) && isGoalType(this.selection?.type)) {
      const stack = goalsAt(this.level, point);
      const current = stack.findIndex(({ type, index }) => type === this.selection.type && index === this.selection.index);
      if (current >= 0) {
        picked = this.selection;
        next = stack[(current + 1) % stack.length];
      }
    }
    this.selection = picked;
    this.#drag = picked && {
      from: point,
      handle,
      original: getElement(this.level, picked),
      next,
      moved: false,
    };
  }

  drag([x, y]) {
    if (!this.#drag) return;
    const { from, handle, original } = this.#drag;
    const [dx, dy] = [x - from[0], y - from[1]];
    if (!this.#drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD * this.unit) return;
    this.#drag.moved = true;
    const { type } = this.selection;
    const changed = handle
      ? applyHandle(this.level, type, original, handle, from, [x, y])
      : keepInside(this.level, type, moveBy(type, original, snap(dx), snap(dy)));
    setElement(this.level, this.selection, changed);
  }

  release() {
    if (!this.#drag) return;
    const { moved, next } = this.#drag;
    if (!moved && next) this.selection = next;
    this.#drag = null;
    this.#commit();
  }

  /* ---------- Acciones ---------- */

  /** Añade un elemento cerca del centro, en un hueco libre, y lo selecciona. */
  add(type) {
    const { x, y, w, h } = bounds(this.level.limites);
    this.#insert(type, NEW_ELEMENTS[type](), [snap(x + w / 2), snap(y + h / 2)]);
  }

  duplicate() {
    if (!this.canRemove) return;
    const { type } = this.selection;
    const original = getElement(this.level, this.selection);
    this.#insert(type, structuredClone(original), centerOf(type, original));
  }

  remove() {
    if (!this.canRemove) return;
    const { type, index } = this.selection;
    this.level[type].splice(index, 1);
    if (type === 'plazas' && !this.level.plazas.length) {
      delete this.level.plazas;
      delete this.level.enOrden;
    }
    this.deselect();
    this.#commit();
  }

  /** Mueve la selección un paso de la cuadrícula en cada eje (-1, 0 o 1). */
  nudge(stepX, stepY) {
    if (!this.selection) return;
    const { type } = this.selection;
    const element = getElement(this.level, this.selection);
    const moved = moveBy(type, element, stepX * GRID, stepY * GRID);
    setElement(this.level, this.selection, keepInside(this.level, type, moved));
    this.#commit('nudge');
  }

  rotate(degrees) {
    const pose = this.selectedPose;
    if (!pose) return;
    pose.dir = (pose.dir + degrees + 360) % 360;
    this.#commit();
  }

  /** Tipo del vehículo aparcado que está seleccionado, o null. */
  get vehicle() {
    return this.selection?.type === 'coches' ? (this.selectedPose.tipo ?? 'coche') : null;
  }

  setVehicle(tipo) {
    if (!this.vehicle) return;
    // El coche es lo normal y no se escribe: así los niveles sin otros vehículos no cambian
    if (tipo === 'coche') delete this.selectedPose.tipo;
    else this.selectedPose.tipo = tipo;
    this.#commit();
  }

  /** La plaza seleccionada; si no hay ninguna, la de siempre. */
  get goal() {
    return isGoalType(this.selection?.type) ? this.selectedPose : this.level.meta;
  }

  toggleOneWay() {
    this.goal.unSentido = !this.goal.unSentido;
    this.#commit();
  }

  /** ¿Hay más de una plaza, y por tanto algo que ordenar? */
  get canOrder() {
    return Boolean(this.level.plazas);
  }

  toggleOrder() {
    if (!this.canOrder) return;
    if (this.level.enOrden) delete this.level.enOrden;
    else this.level.enOrden = true;
    this.#commit();
  }

  /** Turno de la plaza seleccionada, desde 1, o null. */
  get turn() {
    if (!this.level.enOrden || !isGoalType(this.selection?.type)) return null;
    return (this.selection.index ?? -1) + 2;
  }

  /** Adelanta (-1) o retrasa (1) el turno de la plaza seleccionada. */
  moveTurn(by) {
    const { turn } = this;
    const goals = goalsOf(this.level);
    const target = turn - 1 + by;
    if (!turn || !goals[target]) return;
    goals.splice(target, 0, ...goals.splice(turn - 1, 1));
    [this.level.meta, ...this.level.plazas] = goals;
    this.selection = goalAt(target);
    this.#commit();
  }

  get city() {
    return this.level.ciudad ?? DEFAULT_CITY;
  }

  setCity(city) {
    // La ciudad por defecto no se escribe: así los niveles anteriores no cambian
    if (city === DEFAULT_CITY) delete this.level.ciudad;
    else this.level.ciudad = city;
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
    // Al encoger, nada debe quedar fuera, donde no se podría tocar
    for (const type of Object.keys(NEW_ELEMENTS)) {
      if (!this.level[type]) continue; // las plazas añadidas son opcionales
      this.level[type] = this.level[type].map((element) => keepInside(this.level, type, element));
    }
    for (const type of ['inicio', 'meta']) {
      this.level[type] = keepInside(this.level, type, this.level[type]);
    }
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

  deselect() {
    this.selection = null;
    this.#drag = null;
  }

  #insert(type, element, near) {
    if (type === 'plazas') {
      if (goalsOf(this.level).length >= MAX_GOALS) return;
      this.level.plazas ??= [];
    }
    this.level[type].push(placeInFreeSpot(this.level, type, element, near));
    this.#drag = null;
    this.selection = { type, index: this.level[type].length - 1 };
    this.#commit();
  }

  #commit(key) {
    if (this.#history.record(this.level, key)) this.#onChange();
  }

  #restore(level) {
    this.level = level;
    this.deselect();
    this.#onChange();
  }
}
