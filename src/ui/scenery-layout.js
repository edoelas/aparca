/* Reparte la decoración alrededor de un nivel. Cada celda se decide por separado a partir de una
   semilla: el mismo nivel tiene siempre el mismo entorno, aunque cambie el tamaño de la pantalla. */
import { bounds, distanceToEdge, isInside } from '../game/geometry.js';

// Escala: un coche mide 80 y equivale a unos 4 metros, así que un metro son 20 unidades
const HOUSE_CELL = 400;
const HOUSE_CHANCE = 0.45;
const HOUSE_GAP = 26; // hasta el nivel: deja sitio para la acera
const PLANT_CELL = 130;
const PLANT_CHANCE = 0.4;
const PLANT_GAP = 14;

export function seedFrom(text) {
  let seed = 2166136261;
  for (const char of text) seed = Math.imul(seed ^ char.codePointAt(0), 16777619);
  return seed >>> 0;
}

/** Generador de números de 0 a 1 propio de cada celda. */
function randomFor(seed, column, row) {
  let state = seed ^ Math.imul(column + 1000, 374761393) ^ Math.imul(row + 1000, 668265263);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Recorre las celdas que tocan un área, contando desde la esquina del nivel. */
function* cellsIn(area, origin, size) {
  const first = (start, zero) => Math.floor((start - zero) / size) - 1;
  const last = (end, zero) => Math.ceil((end - zero) / size) + 1;
  for (let row = first(area.y, origin.y); row <= last(area.y + area.h, origin.y); row++) {
    for (let column = first(area.x, origin.x); column <= last(area.x + area.w, origin.x); column++) {
      yield { column, row, x: origin.x + column * size, y: origin.y + row * size };
    }
  }
}

/**
 * @param area parte visible, en coordenadas del nivel
 * @returns { houses: [{ x, y, w, h, color }], plants: [{ x, y, radius, isBush, color }] }, por su centro;
 *   "color" va de 0 a 1
 */
export function layoutScenery(limits, area, seed) {
  const origin = bounds(limits);
  const isClear = (x, y, distance) =>
    !isInside([x, y], limits) && distanceToEdge([x, y], limits) > distance;

  const houses = [];
  for (const cell of cellsIn(area, origin, HOUSE_CELL)) {
    const random = randomFor(seed, cell.column, cell.row);
    if (random() > HOUSE_CHANCE) continue;
    const isWide = random() < 0.5;
    const [long, short] = [220 + random() * 80, 150 + random() * 40];
    const [w, h] = isWide ? [long, short] : [short, long];
    const x = cell.x + w / 2 + random() * (HOUSE_CELL - w - 20);
    const y = cell.y + h / 2 + random() * (HOUSE_CELL - h - 20);
    if (isClear(x, y, Math.hypot(w, h) / 2 + HOUSE_GAP)) {
      houses.push({ x, y, w, h, color: random() });
    }
  }

  const plants = [];
  for (const cell of cellsIn(area, origin, PLANT_CELL)) {
    const random = randomFor(seed + 1, cell.column, cell.row);
    if (random() > PLANT_CHANCE) continue;
    const isBush = random() < 0.35;
    const radius = isBush ? 10 + random() * 4 : 30 + random() * 12;
    // Sin salirse de su celda, para que no se amontonen
    const x = cell.x + radius + random() * (PLANT_CELL - radius * 2);
    const y = cell.y + radius + random() * (PLANT_CELL - radius * 2);
    const onHouse = houses.some(
      (house) =>
        Math.abs(house.x - x) < house.w / 2 + radius && Math.abs(house.y - y) < house.h / 2 + radius,
    );
    if (!onHouse && isClear(x, y, radius + PLANT_GAP)) {
      plants.push({ x, y, radius, isBush, color: random() });
    }
  }
  return { houses, plants };
}
