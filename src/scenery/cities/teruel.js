/* Teruel: torres mudéjares de ladrillo y cerámica verde, la plaza del Torico, casas de tierra rojiza,
   campos de cereal y pinares. */
import { addGarden } from '../gardens.js';
import { addHouse, addTerraces } from '../lots.js';
import { BASE_COLORS } from './base-colors.js';

const STREET = 30;
const MARGIN = STREET / 2 + 14; // del borde de la parcela a lo que hay dentro
const PINE_GAP = 66;

const colors = {
  dark: {
    ...BASE_COLORS.dark,
    ground: '#7a5f4d',
    lawn: '#74704d',
    path: '#987c63',
    roofs: [['#a9694c', '#8f563e'], ['#b27a58', '#986448']], // vertiente iluminada y en sombra
    terraces: ['#b88a66', '#a5714f', '#c29c7a'],
    walls: '#74523f',
    crops: ['#b39a55', '#a88c4c', '#bda763'],
    brick: ['#b87a58', '#93583f'],
    glaze: ['#4e8f6d', '#d2cdb9'], // cerámica verde y blanca
    leaves: [['#5f7a52', '#728c60'], ['#58754f', '#6b875d'], ['#6f7a4d', '#828c5c']],
  },
  light: {
    ...BASE_COLORS.light,
    ground: '#f3dfd0',
    lawn: '#e6e6c6',
    path: '#e4cbb6',
    roofs: [['#e9b79c', '#dda58a'], ['#ecc4a6', '#e0b394']],
    terraces: ['#f0d3ba', '#e8bfa3', '#f5e0cc'],
    walls: '#cfa78d',
    crops: ['#ecdca4', '#e6d295', '#f0e3b4'],
    brick: ['#e6b295', '#cf9477'],
    glaze: ['#8cc4a5', '#fbf8ee'],
    leaves: [['#b3cca3', '#c6dab6'], ['#acc8a5', '#bfd6b6'], ['#c6cd9e', '#d5dab3']],
  },
};

const inner = ({ x, y, w, h }) => ({ x, y, w: w - MARGIN * 2, h: h - MARGIN * 2 });

/** Iglesia con su torre mudéjar en medio, como la del Salvador, sobre una plaza. */
function addMudejarTower(lot, kit) {
  const room = inner(lot);
  const scale = Math.min(1, room.w / 300, room.h / 200);
  if (scale < 0.6) return false;
  kit.ground({ kind: 'paving', ...room });
  const [side, depth] = [74 * scale, 100 * scale];
  const nave = (Math.min(room.w, 330) - side) / 2;
  for (const at of [-1, 1]) {
    kit.place({ kind: 'nave', x: lot.x + (at * (side + nave)) / 2, y: lot.y, w: nave, h: depth, color: 0 });
  }
  kit.place({ kind: 'mudejar', x: lot.x, y: lot.y, w: side, h: side, color: 0 });
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const [x, y] = [lot.x + dx * (room.w / 2 - 28), lot.y + dy * (room.h / 2 - 28)];
    kit.plant({ kind: 'tree', x, y, radius: 21, color: kit.random() });
  }
  return true;
}

/** Plaza del Torico: la fuente con su columna, entre dos hileras de casas. */
function addTorico(lot, kit) {
  const room = inner(lot);
  if (room.w < 200 || room.h < 250) return false;
  kit.ground({ kind: 'paving', ...room });
  const depth = 76;
  for (const side of [-1, 1]) {
    const y = lot.y + (side * (room.h - depth)) / 2;
    kit.place({ kind: 'terrace', x: lot.x, y, w: room.w, h: depth, color: kit.random() });
  }
  kit.place({ kind: 'torico', x: lot.x, y: lot.y, radius: 36, color: 0 });
  return true;
}

function addPineWood(lot, kit) {
  const room = inner(lot);
  kit.ground({ kind: 'lawn', ...room });
  const fit = (size) => Math.floor((size - 56) / PINE_GAP);
  const [columns, rows] = [fit(room.w), fit(room.h)];
  const shift = () => (kit.random() - 0.5) * 20;
  for (let i = 0; i <= columns; i++) {
    for (let j = 0; j <= rows; j++) {
      if (kit.random() < 0.25) continue; // claros del bosque
      kit.plant({
        kind: 'tree',
        x: lot.x + (i - columns / 2) * PINE_GAP + shift(),
        y: lot.y + (j - rows / 2) * PINE_GAP + shift(),
        radius: 19 + kit.random() * 7,
        color: kit.random(),
      });
    }
  }
}

function addCereal(lot, kit) {
  const room = inner(lot);
  kit.ground({ kind: 'field', ...room, y: lot.y - 7, h: room.h - 14, color: kit.random() });
}

export const teruel = {
  street: { cell: 400, gap: 72, width: STREET, access: 16, chance: 0.7 },
  colors,
  showcaseSeed: 2,
  levelGround: 'paving',
  walls: ['tiles', 'lawn'],
  landmarks: [addMudejarTower, addTorico],
  fillLot(lot, kit) {
    const value = kit.random();
    if (value < 0.35 && addTerraces(inner(lot), kit, 'tree')) return;
    if (value < 0.5 && addHouse(inner(lot), kit)) return;
    if (value < 0.72) addPineWood(lot, kit);
    else if (value < 0.92) addCereal(lot, kit);
    else addGarden(inner(lot), kit);
  },
  scatter: {
    cell: 160,
    chance: 0.15,
    make: (random) => ({ kind: 'tree', radius: 22 + random() * 8, color: random() }),
  },
};
