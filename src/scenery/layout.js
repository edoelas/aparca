/* Reparte el entorno de un nivel: parcelas, calles, farolas y piezas. Es igual para todas las ciudades;
   lo que cambia de una a otra está en cities/. Cada parcela se decide por separado a partir de una
   semilla: el mismo nivel tiene siempre el mismo entorno, aunque cambie el tamaño de la pantalla.
   Escala: un coche mide 80 y equivale a unos 4 metros, así que un metro son 20 unidades. */
import { bounds, clamp, isInside, rect } from '../game/geometry.js';

export const LAMP_RADIUS = 7;
const LAMP_OFFSET = 8; // del borde de la calle a la farola
const LAMP_GAP = 24;
const PLANT_GAP = 14; // de una planta al nivel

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

/**
 * Nivel ficticio para enseñar una ciudad sin circuito: queda justo encima del punto (0, 0), y debajo tiene,
 * centrada, la parcela de un monumento.
 */
export function showcaseLimits({ street: { cell, gap } }) {
  const size = cell - gap * 2;
  return rect(-size / 2, -gap - size, size, size);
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
 * lo cruza. "street" es el borde del nivel por el que siempre pasa una calle.
 */
function divide(start, length, from, to, { gap, cell }, streetFirst) {
  const first = start - gap;
  const last = start + length + gap;
  const count = Math.max(1, Math.round((last - first) / cell));
  const at = (index) => {
    if (index <= 0) return first + index * cell;
    if (index >= count) return last + (index - count) * cell;
    return first + ((last - first) * index) / count;
  };
  return {
    at,
    count,
    street: streetFirst ? 0 : count,
    from: Math.min(0, Math.floor((from - first) / cell) - 1),
    to: count + Math.max(0, Math.ceil((to - last) / cell) + 1),
  };
}

function* lotsIn(columns, rows) {
  for (let row = rows.from; row < rows.to; row++) {
    for (let column = columns.from; column < columns.to; column++) {
      const [left, top] = [columns.at(column), rows.at(row)];
      const [w, h] = [columns.at(column + 1) - left, rows.at(row + 1) - top];
      yield { column, row, left, top, w, h, x: left + w / 2, y: top + h / 2 };
    }
  }
}

/** El único camino que llega al nivel, desde la calle que pasa junto a su lado más largo. */
function accessPath(limits, box, columns, rows, width) {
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
  return { from: point(lines.at(lines.street)), to: point(edge), isMain: false, width };
}

/** ¿Se pisan un círculo y una pieza? A las plantas se les permite rozarse. */
function overlaps({ x, y, radius }, piece) {
  if (piece.radius) return Math.hypot(piece.x - x, piece.y - y) < (piece.radius + radius) * 0.9;
  return Math.abs(piece.x - x) < piece.w / 2 + radius && Math.abs(piece.y - y) < piece.h / 2 + radius;
}

/**
 * @param area parte visible, en coordenadas del nivel
 * @param city uno de los CITY_LOOKS
 * @returns
 *   grounds: suelos y pieces: lo demás, en el orden en que se dibujan (véase pieces/index.js)
 *   paths: [{ from, to, width, isMain }], rectos; los que no son principales llevan a una pieza o al nivel
 *   crossings: [[x, y]], donde se cruzan dos calles
 *   lamps: [{ x, y }]
 */
export function layoutScenery(limits, area, seed, city) {
  const { street } = city;
  const box = bounds(limits);
  const isClear = (x, y, distance) =>
    !isInside([x, y], limits) && distanceToEdge([x, y], limits) > distance;

  const sideRandom = randomFor(seed + 4, 0, 0);
  const columns = divide(box.x, box.w, area.x, area.x + area.w, street, sideRandom() < 0.5);
  const rows = divide(box.y, box.h, area.y, area.y + area.h, street, sideRandom() < 0.5);
  // Salvo en ciudades con "isRing", el nivel solo tiene una calle a un lado y otra arriba o abajo
  const hasStreet = (lines, index) => {
    if (index === lines.street) return true;
    if (index === 0 || index === lines.count) return Boolean(street.isRing);
    if (index > 0 && index < lines.count) return false;
    return randomFor(seed + (lines === columns ? 2 : 3), index, 0)() < street.chance;
  };

  const [grounds, pieces, plants, crossings, posts] = [[], [], [], [], []];
  const paths = [accessPath(limits, box, columns, rows, street.access)];
  const { gap, width } = street;
  grounds.push({
    kind: city.levelGround,
    x: box.x + box.w / 2,
    y: box.y + box.h / 2,
    w: box.w + (gap - width / 2 - 10) * 2,
    h: box.h + (gap - width / 2 - 10) * 2,
  });

  // Los monumentos van en las parcelas de al lado, a la altura del centro del nivel
  const beyond = (lines) => (lines.street === 0 ? -1 : lines.count);
  const middle = (lines) => lines.count >> 1;
  const [beside, above] = seed % 2 ? city.landmarks : [...city.landmarks].reverse();
  const landmarkFor = ({ column, row }) => {
    if (column === beyond(columns) && row === middle(rows)) return beside;
    return column === middle(columns) && row === beyond(rows) ? above : null;
  };

  const addLamp = (x, y) => {
    if (isClear(x, y, LAMP_GAP)) posts.push({ x, y });
  };
  const side = width / 2 + LAMP_OFFSET;
  for (const lot of lotsIn(columns, rows)) {
    const { column, row, left, top, w, h } = lot;
    if (hasStreet(rows, row)) {
      paths.push({ from: [left, top], to: [left + w, top], width, isMain: true });
      addLamp(left + w * 0.35, top + (column % 2 ? side : -side));
    }
    if (hasStreet(columns, column)) {
      paths.push({ from: [left, top], to: [left, top + h], width, isMain: true });
      addLamp(left + (row % 2 ? side : -side), top + h * 0.35);
    }
    if (hasStreet(rows, row) && hasStreet(columns, column)) crossings.push([left, top]);
    const isLevelLot = column >= 0 && column < columns.count && row >= 0 && row < rows.count;
    if (isLevelLot) continue;

    const random = randomFor(seed, column, row);
    /** Punto de la calle más cercana en línea recta desde una pieza, si la parcela da a alguna. */
    const nearestStreet = (piece) =>
      [
        hasStreet(rows, row) && { to: [piece.x, top], distance: piece.y - piece.h / 2 - top },
        hasStreet(rows, row + 1) && { to: [piece.x, top + h], distance: top + h - piece.y - piece.h / 2 },
        hasStreet(columns, column) && { to: [left, piece.y], distance: piece.x - piece.w / 2 - left },
        hasStreet(columns, column + 1) && { to: [left + w, piece.y], distance: left + w - piece.x - piece.w / 2 },
      ]
        .filter(Boolean)
        .sort((a, b) => a.distance - b.distance)[0]?.to;
    /** Lo que usan las ciudades para llenar una parcela. */
    const kit = {
      random,
      pick: (list) => list[Math.floor(random() * list.length)],
      ground: (piece) => grounds.push(piece),
      place: (piece) => pieces.push(piece),
      plant: (plant) => plants.push(plant), // solo se pone si al final su sitio está libre
      nearestStreet,
      connect(piece) {
        const to = nearestStreet(piece);
        if (to) paths.push({ from: [piece.x, piece.y], to, width: street.access, isMain: false });
      },
    };
    if (!landmarkFor(lot)?.(lot, kit)) city.fillLot(lot, kit);
  }

  if (city.scatter) {
    const { cell: size, chance, make } = city.scatter;
    const origin = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
    for (const cell of cellsIn(area, origin, size)) {
      const random = randomFor(seed + 1, cell.column, cell.row);
      if (random() > chance) continue;
      const plant = make(random);
      const free = size - plant.radius * 2; // sin salirse de su celda, para que no se amontonen
      const [x, y] = [cell.x + plant.radius + random() * free, cell.y + plant.radius + random() * free];
      plants.push({ ...plant, x, y });
    }
  }

  const touchesPath = ({ x, y, radius }) =>
    paths.some(({ from, to, width: pathWidth }) => {
      const reach = radius + pathWidth / 2;
      return (
        x > Math.min(from[0], to[0]) - reach && x < Math.max(from[0], to[0]) + reach &&
        y > Math.min(from[1], to[1]) - reach && y < Math.max(from[1], to[1]) + reach
      );
    });
  const lamps = posts.filter((post) => !touchesPath({ ...post, radius: LAMP_RADIUS }));
  for (const plant of plants) {
    const isFree =
      isClear(plant.x, plant.y, plant.radius + PLANT_GAP) &&
      !touchesPath(plant) &&
      !lamps.some((lamp) => Math.hypot(lamp.x - plant.x, lamp.y - plant.y) < plant.radius + 10) &&
      !pieces.some((piece) => overlaps(plant, piece));
    if (isFree) pieces.push(plant);
  }
  return { grounds, pieces, paths, crossings, lamps };
}
