/* Castellón: naranjales de la Plana, casas de pueblo adosadas, el Fadrí junto a la concatedral y el
   templete del parque Ribalta entre palmeras. */
import { addCornerPlants, addGarden } from '../gardens.js';
import { addHouse, addOrangeGrove } from '../lots.js';
import { BASE_COLORS } from './base-colors.js';

const STREET = 36;
const MARGIN = STREET / 2 + 14; // del borde de la parcela a lo que hay dentro
const ROW_DEPTH = 104; // fondo de una hilera de casas

const colors = {
  dark: {
    ...BASE_COLORS.dark,
    ground: '#736556',
    lawn: '#697350',
    path: '#94826b',
    roofs: [['#b8785a', '#a1674c'], ['#b08462', '#9a7153']], // vertiente iluminada y en sombra
    terraces: ['#b9977c', '#a8775c', '#c0ab92'],
    walls: '#7d6a58',
    stone: ['#c4ad82', '#a08a66'],
    glaze: '#4f8f9c', // cerámica
    orange: '#f0933a',
  },
  light: {
    ...BASE_COLORS.light,
    ground: '#f6e9dc',
    lawn: '#e3ebcd',
    path: '#ead9c4',
    roofs: [['#f0c3aa', '#e6b399'], ['#edcfb4', '#e2bfa1']],
    terraces: ['#f3dfcd', '#eec6b0', '#f8ecdf'],
    walls: '#d9bfa9',
    stone: ['#ecdcb8', '#d9c69c'],
    glaze: '#93cad3',
    orange: '#f2a65a',
  },
};

const inner = ({ x, y, w, h }) => ({ x, y, w: w - MARGIN * 2, h: h - MARGIN * 2 });

/** Dos hileras de casas de espaldas, con un patio de naranjos en medio. */
function addTerraces(lot, kit) {
  const room = inner(lot);
  if (room.h < ROW_DEPTH * 2 + 40) return false;
  kit.ground({ kind: 'lawn', ...room });
  for (const side of [-1, 1]) {
    const y = room.y + (side * (room.h - ROW_DEPTH)) / 2;
    kit.place({ kind: 'terrace', x: room.x, y, w: room.w, h: ROW_DEPTH, color: kit.random() });
  }
  const gap = room.h - ROW_DEPTH * 2;
  const count = Math.floor((room.w - 60) / 70);
  for (let i = 0; i <= count; i++) {
    kit.plant({
      kind: 'orangeTree', x: room.x + (i - count / 2) * 70, y: room.y, radius: Math.min(22, gap / 2 - 4), color: kit.random(),
    });
  }
  return true;
}

/** Plaza Mayor: la concatedral y, separado de ella, su campanario. */
function addFadri(lot, kit) {
  const room = inner(lot);
  const scale = Math.min(1, room.w / 320, room.h / 250);
  if (scale < 0.6) return false;
  kit.ground({ kind: 'paving', ...room });
  kit.place({ kind: 'basilica', x: lot.x, y: lot.y, w: 250 * scale, h: 170 * scale, color: 0 });
  kit.place({ kind: 'fadri', x: lot.x - 100 * scale, y: lot.y + 84 * scale, radius: 33 * scale, color: 0 });
  for (const [dx, dy] of [[-130, -88], [-55, -88], [130, 98], [0, 98]]) {
    kit.plant({ kind: 'orangeTree', x: lot.x + dx * scale, y: lot.y + dy * scale, radius: 20 * scale, color: kit.random() });
  }
  return true;
}

/** Parque Ribalta: dos paseos que se cruzan en el templete, con palmeras alrededor. */
function addRibalta(lot, kit) {
  const room = inner(lot);
  if (Math.min(room.w, room.h) < 210) return false;
  kit.ground({ kind: 'lawn', ...room, border: 'hedge' });
  kit.ground({ kind: 'walk', x: lot.x, y: lot.y, w: room.w, h: 30 });
  kit.ground({ kind: 'walk', x: lot.x, y: lot.y, w: 30, h: room.h });
  kit.place({ kind: 'bandstand', x: lot.x, y: lot.y, radius: 40, color: 0 });
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    const [x, y] = [lot.x + Math.cos(angle) * 88, lot.y + Math.sin(angle) * 88];
    kit.plant({ kind: 'palm', x, y, radius: 27, color: kit.random() });
  }
  addCornerPlants(room, kit);
  return true;
}

function addSquare(lot, kit) {
  addGarden(inner(lot), kit);
  kit.place({ kind: kit.pick(['pond', 'bed']), x: lot.x, y: lot.y, radius: 40, color: kit.random() });
}

export const castellon = {
  street: { cell: 420, gap: 74, width: STREET, access: 18, chance: 0.8 },
  colors,
  showcaseSeed: 2,
  levelGround: 'paving',
  walls: ['tiles', 'hedge'],
  landmarks: [addFadri, addRibalta],
  fillLot(lot, kit) {
    const value = kit.random();
    if (value < 0.35 && addTerraces(lot, kit)) return;
    if (value < 0.55 && addHouse(inner(lot), kit)) return;
    if (value < 0.85) addOrangeGrove(inner(lot), kit);
    else addSquare(lot, kit);
  },
  scatter: {
    cell: 170,
    chance: 0.15,
    make: (random) => ({ kind: 'palm', radius: 27 + random() * 5, color: random() }),
  },
};
