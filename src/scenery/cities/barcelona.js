/* Barcelona: manzanas del Eixample con chaflanes y patio, calles anchas con plátanos, la Sagrada Família
   y la plaza ondulada del Park Güell. */
import { addCornerPlants } from '../gardens.js';
import { BASE_COLORS } from './base-colors.js';

const STREET = 104;
const TREE_INSET = STREET / 2 + 15; // árboles en la acera, junto a la calzada
const BLOCK_INSET = TREE_INSET + 14;
const TREE_GAP = 62;

const colors = {
  dark: {
    ...BASE_COLORS.dark,
    ground: '#736f64',
    lawn: '#66754f',
    path: '#57544d',
    marks: '#a19d90',
    terraces: ['#a8775c', '#a48c74', '#94705a', '#b09a80', '#8f8273'], // azoteas
    walls: '#7a6656',
    stone: ['#c0a878', '#9c8660'],
    sand: '#a8977a',
    mosaic: ['#5f9cc0', '#d8a84e', '#c8705e', '#6fa67c', '#d8d2c2'],
  },
  light: {
    ...BASE_COLORS.light,
    ground: '#edeae3',
    lawn: '#d9e5c8',
    path: '#d8d8d6',
    marks: '#f6f5f1',
    terraces: ['#e8c5b0', '#ecd9c4', '#e2bfa9', '#f0e2d0', '#e0d3c4'],
    walls: '#d6bda9',
    stone: ['#e9d9b2', '#d5c193'],
    sand: '#efe3c8',
    mosaic: ['#7fb6d8', '#efbf62', '#e48f7c', '#8cc49a', '#fbf8ee'],
  },
};

const inner = ({ x, y, w, h }) => ({ x, y, w: w - BLOCK_INSET * 2, h: h - BLOCK_INSET * 2 });

/** Hileras de plátanos por los cuatro lados, sin llegar a los cruces. */
function addStreetTrees({ x, y, w, h }, kit) {
  const line = (length, at) => {
    const count = Math.floor((length - 290) / TREE_GAP);
    for (let i = 0; i <= count; i++) {
      for (const side of [-1, 1]) {
        const [px, py] = at((i - count / 2) * TREE_GAP, side);
        kit.plant({ kind: 'tree', x: px, y: py, radius: 13, color: kit.random() });
      }
    }
  };
  line(w, (along, side) => [x + along, y + side * (h / 2 - TREE_INSET)]);
  line(h, (along, side) => [x + side * (w / 2 - TREE_INSET), y + along]);
}

function addBlock(lot, kit) {
  addStreetTrees(lot, kit);
  kit.place({ kind: 'block', ...inner(lot), color: kit.random() });
}

function addSquare(lot, kit) {
  addStreetTrees(lot, kit);
  const room = inner(lot);
  kit.ground({ kind: 'lawn', ...room, border: 'hedge' });
  kit.place({ kind: kit.pick(['pond', 'bed']), x: lot.x, y: lot.y, radius: 40, color: kit.random() });
  addCornerPlants(room, kit);
}

/** Basílica en planta de cruz, con las torres de sus tres fachadas y las del centro. */
function addSagradaFamilia(lot, kit) {
  const room = inner(lot);
  const scale = Math.min(1, room.w / 300, room.h / 230);
  if (scale < 0.6) return false;
  addStreetTrees(lot, kit);
  kit.ground({ kind: 'lawn', ...room });
  const [w, h] = [270 * scale, 190 * scale];
  kit.place({ kind: 'basilica', x: lot.x, y: lot.y, w, h, color: 0 });
  const spire = (dx, dy, radius) =>
    kit.place({
      kind: 'spire', x: lot.x + dx * w, y: lot.y + dy * h, radius: radius * scale, color: kit.random(),
    });
  for (const at of [-0.15, -0.05, 0.05, 0.15]) spire(-0.46, at, 10); // Glòria
  for (const side of [-1, 1]) {
    for (const at of [0.1, 0.16, 0.22, 0.28]) spire(at, side * 0.45, 9); // Naixement y Passió
  }
  for (const [dx, dy] of [[0.11, -0.12], [0.27, -0.12], [0.11, 0.12], [0.27, 0.12]]) spire(dx, dy, 11);
  spire(0.42, 0, 13); // Mare de Déu
  spire(0.19, 0, 19); // Jesucrist
  addCornerPlants(room, kit);
  return true;
}

function addParkGuell(lot, kit) {
  const room = inner(lot);
  const radius = Math.min(room.w, room.h, 270) / 2;
  if (radius < 75) return false;
  addStreetTrees(lot, kit);
  kit.ground({ kind: 'lawn', ...room });
  kit.place({ kind: 'mosaicPlaza', x: lot.x, y: lot.y, radius, color: 0 });
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const [x, y] = [lot.x + dx * (room.w / 2 - 34), lot.y + dy * (room.h / 2 - 34)];
    kit.plant({ kind: 'palm', x, y, radius: 25, color: kit.random() });
  }
  return true;
}

export const barcelona = {
  street: { cell: 520, gap: 92, width: STREET, access: 50, chance: 1, isRing: true, isRoad: true },
  colors,
  showcaseSeed: 2,
  levelGround: 'paving',
  walls: ['tiles', 'lawn'],
  landmarks: [addSagradaFamilia, addParkGuell],
  fillLot(lot, kit) {
    if (kit.random() < 0.85) addBlock(lot, kit);
    else addSquare(lot, kit);
  },
};
