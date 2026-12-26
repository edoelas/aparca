/* Reparte la decoración alrededor de un nivel. Cada celda se decide por separado a partir de una
   semilla: el mismo nivel tiene siempre el mismo entorno, aunque cambie el tamaño de la pantalla. */
import { bounds, distanceToEdge, isInside } from '../game/geometry.js';

// Escala: un coche mide 80 y equivale a unos 4 metros, así que un metro son 20 unidades
const HOUSE_CELL = 400; // parcela; los caminos van por sus bordes
const HOUSE_CHANCE = 0.45;
const HOUSE_GAP = 26; // hasta el nivel: deja sitio para la acera
const LOT_MARGIN = 26; // del borde de la parcela al césped
const GARDEN_CHANCE = 0.6; // en las parcelas sin casa
export const BED_RADIUS = 32;
export const PATH_WIDTH = 24;
const PATH_CHANCE = 0.6;
const LAMP_OFFSET = PATH_WIDTH / 2 + 8;
const LAMP_GAP = 24;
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

/** Recorre las celdas que tocan un área, contando desde el centro del nivel. */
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
 * @returns
 *   houses: [{ x, y, w, h, color }] y plants: [{ x, y, radius, isBush, color }], por su centro
 *   lawns: [{ x, y, w, h }], por su esquina
 *   beds: [{ x, y, color }], parterres de flores
 *   paths: [{ from, to, isMain }], de punto a punto; los que no son principales llevan a una casa
 *   lamps: [{ x, y }]
 *   "color" va de 0 a 1
 */
export function layoutScenery(limits, area, seed) {
  const box = bounds(limits);
  const origin = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  const isClear = (x, y, distance) =>
    !isInside([x, y], limits) && distanceToEdge([x, y], limits) > distance;

  // Los caminos centrales están siempre: son los que llevan al aparcamiento
  const hasPath = (index, isVertical) => {
    if (index === 0) return true;
    const half = (isVertical ? box.w : box.h) / 2;
    const runsAlongLevel = Math.abs(Math.abs(index) * HOUSE_CELL - half) < PATH_WIDTH * 1.5;
    return !runsAlongLevel && randomFor(seed + (isVertical ? 2 : 3), index, 0)() < PATH_CHANCE;
  };

  const [houses, lawns, beds, paths, lamps] = [[], [], [], [], []];
  const addLamp = (x, y) => {
    if (isClear(x, y, LAMP_GAP)) lamps.push({ x, y });
  };
  for (const cell of cellsIn(area, origin, HOUSE_CELL)) {
    const { x: left, y: top, column, row } = cell;
    const [right, bottom] = [left + HOUSE_CELL, top + HOUSE_CELL];
    if (hasPath(row, false)) {
      paths.push({ from: [left, top], to: [right, top], isMain: true });
      addLamp(left + HOUSE_CELL * 0.25, top - LAMP_OFFSET);
      addLamp(left + HOUSE_CELL * 0.75, top + LAMP_OFFSET);
    }
    if (hasPath(column, true)) {
      paths.push({ from: [left, top], to: [left, bottom], isMain: true });
      addLamp(left - LAMP_OFFSET, top + HOUSE_CELL * 0.5);
    }

    const random = randomFor(seed, column, row);
    const size = HOUSE_CELL - LOT_MARGIN * 2;
    const lawn = { x: left + LOT_MARGIN, y: top + LOT_MARGIN, w: size, h: size };
    const addGarden = () => {
      if (random() > GARDEN_CHANCE) return;
      lawns.push(lawn);
      const bed = {
        x: left + HOUSE_CELL * (0.3 + random() * 0.4),
        y: top + HOUSE_CELL * (0.3 + random() * 0.4),
        color: random(),
      };
      if (isClear(bed.x, bed.y, BED_RADIUS + PLANT_GAP)) beds.push(bed);
    };
    if (random() > HOUSE_CHANCE) {
      addGarden();
      continue;
    }
    const isWide = random() < 0.5;
    const [long, short] = [220 + random() * 80, 150 + random() * 40];
    const [w, h] = isWide ? [long, short] : [short, long];
    const margin = LOT_MARGIN + 14;
    const x = left + margin + w / 2 + random() * (HOUSE_CELL - w - margin * 2);
    const y = top + margin + h / 2 + random() * (HOUSE_CELL - h - margin * 2);
    if (!isClear(x, y, Math.hypot(w, h) / 2 + HOUSE_GAP)) {
      addGarden();
      continue;
    }
    houses.push({ x, y, w, h, color: random() });
    lawns.push(lawn);
    // De la puerta al camino más cercano, si la parcela da a alguno
    const exits = [
      hasPath(row, false) && { to: [x, top], distance: y - h / 2 - top },
      hasPath(row + 1, false) && { to: [x, bottom], distance: bottom - y - h / 2 },
      hasPath(column, true) && { to: [left, y], distance: x - w / 2 - left },
      hasPath(column + 1, true) && { to: [right, y], distance: right - x - w / 2 },
    ].filter(Boolean);
    if (exits.length) {
      const { to } = exits.reduce((best, exit) => (exit.distance < best.distance ? exit : best));
      paths.push({ from: [x, y], to, isMain: false });
    }
  }

  // Todos los caminos son horizontales o verticales
  const touchesPath = (x, y, radius) =>
    paths.some(({ from, to }) => {
      const reach = radius + PATH_WIDTH / 2;
      return (
        x > Math.min(from[0], to[0]) - reach && x < Math.max(from[0], to[0]) + reach &&
        y > Math.min(from[1], to[1]) - reach && y < Math.max(from[1], to[1]) + reach
      );
    });
  const isNear = (list, x, y, distance) =>
    list.some((item) => Math.hypot(item.x - x, item.y - y) < distance);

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
    const isFree =
      !onHouse &&
      !touchesPath(x, y, radius) &&
      !isNear(beds, x, y, radius + BED_RADIUS + 6) &&
      !isNear(lamps, x, y, radius + 10);
    if (isFree && isClear(x, y, radius + PLANT_GAP)) {
      plants.push({ x, y, radius, isBush, color: random() });
    }
  }
  return { houses, plants, lawns, beds, paths, lamps };
}
