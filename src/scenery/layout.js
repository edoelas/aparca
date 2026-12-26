/* Reparte la decoración alrededor de un nivel. Cada celda se decide por separado a partir de una
   semilla: el mismo nivel tiene siempre el mismo entorno, aunque cambie el tamaño de la pantalla. */
import { bounds, clamp, isInside } from '../game/geometry.js';

// Escala: un coche mide 80 y equivale a unos 4 metros, así que un metro son 20 unidades
const HOUSE_CELL = 400; // parcela; los caminos van por sus bordes
// Todas las casas miden lo mismo, para que la proporción con los coches sea igual en cada nivel
const HOUSE = { long: 280, short: 180 };
const HOUSE_CHANCE = 0.45;
const HOUSE_GAP = 26; // hasta el nivel: deja sitio para la acera
const LOT_MARGIN = 26; // del borde de la parcela al césped
const GARDEN_CHANCE = 0.6; // en las parcelas sin casa
const BORDERS = ['wood', 'hedge', null];
const FEATURES = ['bed', 'pond', 'pergola'];
const FEATURE_RADIUS = 46; // en el que cabe cualquiera de ellos
export const PERGOLA = { w: 74, h: 52 };
const STONE_STEP = 24;
const CORNER_CHANCE = 0.6; // de que una esquina del jardín tenga plantas
const GARDEN_PLANTS = ['bush', 'spiky', 'leafy', 'flowery'];
export const PATH_WIDTH = 24;
const PATH_CHANCE = 0.6;
const LEVEL_GAP = 70; // del nivel a los bordes de su parcela
const LAMP_OFFSET = PATH_WIDTH / 2 + 8;
export const LAMP_RADIUS = 7;
const LAMP_GAP = 24;
const TREE_CELL = 130;
const TREE_CHANCE = 0.26;
const PLANT_GAP = 14;

/** Distancia de un punto al borde de un polígono, esté dentro o fuera. */
export function distanceToEdge([x, y], polygon) {
  const distances = polygon.map(([ax, ay], i) => {
    const [bx, by] = polygon[(i + 1) % polygon.length];
    const [dx, dy] = [bx - ax, by - ay];
    const along = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(x - ax - dx * along, y - ay - dy * along);
  });
  return Math.min(...distances);
}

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
 * Reparte un eje en parcelas. El nivel ocupa las suyas, de la 0 a "count" - 1, y ningún borde exterior
 * lo cruza. "street" es el borde del nivel por el que pasa un camino.
 */
function divide(start, length, from, to, streetFirst) {
  const first = start - LEVEL_GAP;
  const last = start + length + LEVEL_GAP;
  const count = Math.max(1, Math.round((last - first) / HOUSE_CELL));
  const at = (index) => {
    if (index <= 0) return first + index * HOUSE_CELL;
    if (index >= count) return last + (index - count) * HOUSE_CELL;
    return first + ((last - first) * index) / count;
  };
  return {
    at,
    count,
    street: streetFirst ? 0 : count,
    from: Math.min(0, Math.floor((from - first) / HOUSE_CELL) - 1),
    to: count + Math.max(0, Math.ceil((to - last) / HOUSE_CELL) + 1),
  };
}

function* lotsIn(columns, rows) {
  for (let row = rows.from; row < rows.to; row++) {
    for (let column = columns.from; column < columns.to; column++) {
      yield {
        column,
        row,
        left: columns.at(column),
        right: columns.at(column + 1),
        top: rows.at(row),
        bottom: rows.at(row + 1),
      };
    }
  }
}

/** El único camino que llega al nivel, desde la calle que pasa junto a su lado más largo. */
function accessPath(limits, box, columns, rows) {
  const axis = box.h >= box.w ? 0 : 1; // 0: entra en horizontal
  const lines = axis === 0 ? columns : rows;
  const [start, length] = axis === 0 ? [box.x, box.w] : [box.y, box.h];
  const edge = lines.street === 0 ? start : start + length;
  // Al centro del tramo más largo que dé a esa calle; si solo da una esquina, a la esquina
  const touching = limits
    .map((point, i) => [point, limits[(i + 1) % limits.length]])
    .filter(([a]) => Math.abs(a[axis] - edge) < 1)
    .map(([a, b]) => (Math.abs(b[axis] - edge) < 1 ? [a, b] : [a, a]));
  const size = ([a, b]) => Math.abs(a[1 - axis] - b[1 - axis]);
  const [a, b] = touching.reduce((best, side) => (size(side) > size(best) ? side : best));
  const across = (a[1 - axis] + b[1 - axis]) / 2;
  const point = (along) => (axis === 0 ? [along, across] : [across, along]);
  return { from: point(lines.at(lines.street)), to: point(edge), isMain: false };
}

/** Grupos de tres plantas en las esquinas de un jardín: una grande y dos pequeñas a sus lados. */
function cornerPlants({ x, y, w, h }, random) {
  const plants = [];
  for (const [cornerX, toRight] of [[x, 1], [x + w, -1]]) {
    for (const [cornerY, toBottom] of [[y, 1], [y + h, -1]]) {
      if (random() > CORNER_CHANCE) continue;
      for (const [dx, dy, size] of [[38, 38, 19], [74, 32, 12], [32, 74, 12]]) {
        plants.push({
          x: cornerX + dx * toRight,
          y: cornerY + dy * toBottom,
          radius: size + random() * 3,
          kind: GARDEN_PLANTS[Math.floor(random() * GARDEN_PLANTS.length)],
          color: random(),
        });
      }
    }
  }
  return plants;
}

/** Losas desde el borde de lo que hay en un jardín hasta el camino. */
function stepsBetween([x, y], [toX, toY]) {
  const distance = Math.hypot(toX - x, toY - y);
  const [dx, dy] = [(toX - x) / distance, (toY - y) / distance];
  const steps = [];
  for (let at = FEATURE_RADIUS + 4; at < distance - PATH_WIDTH / 2 - 6; at += STONE_STEP) {
    steps.push({ x: x + dx * at, y: y + dy * at });
  }
  return steps;
}

/**
 * @param area parte visible, en coordenadas del nivel
 * @returns
 *   houses: [{ x, y, w, h, color }] y plants: [{ x, y, radius, kind, color }], por su centro
 *   lawns: [{ x, y, w, h, border }], por su esquina; "border" es "wood", "hedge" o null
 *   features: [{ x, y, kind, color }], lo que hay en el centro de un jardín
 *   stones: [{ x, y }], losas que llevan hasta allí
 *   paths: [{ from, to, isMain }], de punto a punto; los que no son principales llevan a una casa o al nivel
 *   lamps: [{ x, y }]
 *   "color" va de 0 a 1
 */
export function layoutScenery(limits, area, seed) {
  const box = bounds(limits);
  const origin = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  const isClear = (x, y, distance) =>
    !isInside([x, y], limits) && distanceToEdge([x, y], limits) > distance;

  const sideRandom = randomFor(seed + 4, 0, 0);
  const columns = divide(box.x, box.w, area.x, area.x + area.w, sideRandom() < 0.5);
  const rows = divide(box.y, box.h, area.y, area.y + area.h, sideRandom() < 0.5);
  // El nivel hace esquina: solo tiene un camino a un lado y otro arriba o abajo
  const hasPath = (lines, index) => {
    if (index === lines.street) return true;
    if (index >= 0 && index <= lines.count) return false;
    return randomFor(seed + (lines === columns ? 2 : 3), index, 0)() < PATH_CHANCE;
  };

  const [houses, lawns, features, stones, paths, posts] = [[], [], [], [], [], []];
  const corners = []; // sitios para plantas, que se ocupan si al final están libres
  const addLamp = (x, y) => {
    if (isClear(x, y, LAMP_GAP)) posts.push({ x, y });
  };
  paths.push(accessPath(limits, box, columns, rows));
  lawns.push({
    x: box.x - LEVEL_GAP + LOT_MARGIN,
    y: box.y - LEVEL_GAP + LOT_MARGIN,
    w: box.w + (LEVEL_GAP - LOT_MARGIN) * 2,
    h: box.h + (LEVEL_GAP - LOT_MARGIN) * 2,
    border: null,
  });

  for (const cell of lotsIn(columns, rows)) {
    const { column, row, left, top, right, bottom } = cell;
    const [width, height] = [right - left, bottom - top];
    if (hasPath(rows, row)) {
      paths.push({ from: [left, top], to: [right, top], isMain: true });
      addLamp(left + width * 0.35, top + (column % 2 ? LAMP_OFFSET : -LAMP_OFFSET));
    }
    if (hasPath(columns, column)) {
      paths.push({ from: [left, top], to: [left, bottom], isMain: true });
      addLamp(left + (row % 2 ? LAMP_OFFSET : -LAMP_OFFSET), top + height * 0.35);
    }
    const isLevelLot = column >= 0 && column < columns.count && row >= 0 && row < rows.count;
    if (isLevelLot) continue;

    const random = randomFor(seed, column, row);
    const lawn = {
      x: left + LOT_MARGIN,
      y: top + LOT_MARGIN,
      w: width - LOT_MARGIN * 2,
      h: height - LOT_MARGIN * 2,
    };
    // Del borde de algo centrado en (x, y) al camino más cercano, si la parcela da a alguno
    const nearestExit = (x, y, w, h) =>
      [
        hasPath(rows, row) && { to: [x, top], distance: y - h / 2 - top },
        hasPath(rows, row + 1) && { to: [x, bottom], distance: bottom - y - h / 2 },
        hasPath(columns, column) && { to: [left, y], distance: x - w / 2 - left },
        hasPath(columns, column + 1) && { to: [right, y], distance: right - x - w / 2 },
      ]
        .filter(Boolean)
        .sort((a, b) => a.distance - b.distance)[0]?.to;
    const addLawn = () => {
      lawns.push({ ...lawn, border: BORDERS[Math.floor(random() * BORDERS.length)] });
      corners.push(...cornerPlants(lawn, random));
    };
    const addGarden = () => {
      if (random() > GARDEN_CHANCE) return;
      addLawn();
      const feature = {
        kind: FEATURES[Math.floor(random() * FEATURES.length)],
        x: left + width * (0.3 + random() * 0.4),
        y: top + height * (0.3 + random() * 0.4),
        color: random(),
      };
      if (!isClear(feature.x, feature.y, FEATURE_RADIUS + PLANT_GAP)) return;
      features.push(feature);
      const exit = nearestExit(feature.x, feature.y, 0, 0);
      if (exit) stones.push(...stepsBetween([feature.x, feature.y], exit));
    };
    if (random() > HOUSE_CHANCE) {
      addGarden();
      continue;
    }
    const isWide = random() < 0.5;
    const [w, h] = isWide ? [HOUSE.long, HOUSE.short] : [HOUSE.short, HOUSE.long];
    const margin = LOT_MARGIN + 14;
    const x = left + margin + w / 2 + random() * (width - w - margin * 2);
    const y = top + margin + h / 2 + random() * (height - h - margin * 2);
    const fits = w + margin * 2 <= width && h + margin * 2 <= height;
    if (!fits || !isClear(x, y, Math.hypot(w, h) / 2 + HOUSE_GAP)) {
      addGarden();
      continue;
    }
    houses.push({ x, y, w, h, color: random() });
    addLawn();
    const exit = nearestExit(x, y, w, h);
    if (exit) paths.push({ from: [x, y], to: exit, isMain: false });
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
  const lamps = posts.filter(({ x, y }) => !touchesPath(x, y, LAMP_RADIUS));
  const isNear = (list, x, y, distance) =>
    list.some((item) => Math.hypot(item.x - x, item.y - y) < distance);

  const plants = [];
  const addPlant = (plant) => {
    const { x, y, radius } = plant;
    const onHouse = houses.some(
      (house) =>
        Math.abs(house.x - x) < house.w / 2 + radius && Math.abs(house.y - y) < house.h / 2 + radius,
    );
    const isFree =
      !onHouse &&
      !touchesPath(x, y, radius) &&
      !isNear(features, x, y, radius + FEATURE_RADIUS) &&
      !isNear(stones, x, y, radius + 10) &&
      !isNear(lamps, x, y, radius + 10) &&
      !plants.some((other) => Math.hypot(other.x - x, other.y - y) < (other.radius + radius) * 0.9);
    if (isFree && isClear(x, y, radius + PLANT_GAP)) plants.push(plant);
  };
  corners.forEach(addPlant);
  for (const cell of cellsIn(area, origin, TREE_CELL)) {
    const random = randomFor(seed + 1, cell.column, cell.row);
    if (random() > TREE_CHANCE) continue;
    const radius = 34 + random() * 6;
    // Sin salirse de su celda, para que no se amontonen
    const x = cell.x + radius + random() * (TREE_CELL - radius * 2);
    const y = cell.y + radius + random() * (TREE_CELL - radius * 2);
    addPlant({ x, y, radius, kind: 'tree', color: random() });
  }
  return { houses, plants, lawns, features, stones, paths, lamps };
}
