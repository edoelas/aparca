/* Madrid: manzanas cerradas de esquinas rectas, calles anchas arboladas, la Puerta de Alcalá y el estanque
   del Retiro. */
import { addCornerPlants } from '../gardens.js';
import { addStreetTrees } from '../lots.js';
import { BASE_COLORS } from './base-colors.js';

const STREET = 96;
const TREE_INSET = STREET / 2 + 15; // árboles en la acera, junto a la calzada
const BLOCK_INSET = TREE_INSET + 14;

const colors = {
  dark: {
    ...BASE_COLORS.dark,
    ground: '#77716a',
    lawn: '#5f7550',
    path: '#54545a',
    marks: '#a3a19b',
    terraces: ['#a86d58', '#8d8f98', '#b08a72', '#9b6150', '#a59c90'], // teja, pizarra y azotea
    walls: '#6f625a',
    stone: ['#c2b8a6', '#9d9484'],
    sand: '#a3927a',
  },
  light: {
    ...BASE_COLORS.light,
    ground: '#efeae4',
    lawn: '#d5e4c6',
    path: '#d6d6da',
    marks: '#f7f6f3',
    terraces: ['#ebbfae', '#cfd2da', '#eed3c0', '#e2b09f', '#e9e1d6'],
    walls: '#cdb8ab',
    stone: ['#ebe3d3', '#d3c8b5'],
    sand: '#eee0ca',
  },
};

const inner = ({ x, y, w, h }) => ({ x, y, w: w - BLOCK_INSET * 2, h: h - BLOCK_INSET * 2 });

function addBlock(lot, kit) {
  addStreetTrees(lot, kit, TREE_INSET);
  kit.place({ kind: 'block', isSquare: true, ...inner(lot), color: kit.random() });
}

function addSquare(lot, kit) {
  addStreetTrees(lot, kit, TREE_INSET);
  const room = inner(lot);
  kit.ground({ kind: 'lawn', ...room, border: 'hedge' });
  kit.place({ kind: kit.pick(['pond', 'bed']), x: lot.x, y: lot.y, radius: 40, color: kit.random() });
  addCornerPlants(room, kit);
}

/** Puerta de Alcalá, sobre césped y con parterres a los lados. */
function addPuertaDeAlcala(lot, kit) {
  const room = inner(lot);
  const scale = Math.min(1, room.w / 260);
  if (scale < 0.6) return false;
  addStreetTrees(lot, kit, TREE_INSET);
  kit.ground({ kind: 'lawn', ...room, border: 'hedge' });
  kit.ground({ kind: 'walk', x: lot.x, y: lot.y, w: 210 * scale, h: room.h });
  kit.place({ kind: 'arch', x: lot.x, y: lot.y, w: 220 * scale, h: 58 * scale, color: 0 });
  addCornerPlants(room, kit);
  return true;
}

/** El Retiro: el estanque, con la columnata de Alfonso XII en un lado, y árboles alrededor. */
function addRetiro(lot, kit) {
  const room = inner(lot);
  if (room.w < 200 || room.h < 200) return false;
  addStreetTrees(lot, kit, TREE_INSET);
  kit.ground({ kind: 'lawn', ...room });
  const pond = { x: lot.x - 24, y: lot.y, w: room.w - 110, h: room.h - 104 };
  kit.place({ kind: 'pool', ...pond, color: 0 });
  kit.place({ kind: 'colonnade', x: pond.x + pond.w / 2 + 6, y: lot.y, radius: Math.min(48, pond.h / 2 - 4), color: 0 });
  const count = Math.floor((room.w - 40) / 54);
  for (let i = 0; i <= count; i++) {
    for (const side of [-1, 1]) {
      kit.plant({
        kind: 'tree', x: lot.x + (i - count / 2) * 54, y: lot.y + side * (room.h / 2 - 25), radius: 21, color: kit.random(),
      });
    }
  }
  return true;
}

export const madrid = {
  street: { cell: 500, gap: 90, width: STREET, access: 48, chance: 1, isRing: true, isRoad: true },
  colors,
  showcaseSeed: 2,
  levelGround: 'paving',
  walls: ['hedge', 'lawn'],
  landmarks: [addPuertaDeAlcala, addRetiro],
  fillLot(lot, kit) {
    if (kit.random() < 0.8) addBlock(lot, kit);
    else addSquare(lot, kit);
  },
};
