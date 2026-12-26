/* Valencia: huerta con acequias y barracas, naranjos, casas de teja, L'Hemisfèric y una cúpula azul. */
import { addGarden, addStones } from '../gardens.js';
import { BASE_COLORS } from './base-colors.js';

const MARGIN = 26; // del borde de la parcela a lo que hay dentro
const HOUSE = { long: 280, short: 180 };
const TREE_GAP = 62;

const colors = {
  dark: {
    ...BASE_COLORS.dark,
    ground: '#686150',
    lawn: '#677154',
    path: '#8d8069',
    roofs: [['#b57f62', '#a06e54'], ['#ab8468', '#977258']], // vertiente iluminada y en sombra
    crops: ['#6f8a4c', '#82995a', '#5f8056'],
    straw: ['#b39a66', '#9a8354'],
    dome: ['#4f7fb8', '#7ba3d0'],
    orange: '#f0933a',
  },
  light: {
    ...BASE_COLORS.light,
    ground: '#f4eddc',
    lawn: '#e6edd6',
    path: '#e8dcc3',
    roofs: [['#eec9b4', '#e5bba4'], ['#ebd2bb', '#e0c4aa']],
    crops: ['#cbdeb0', '#d9e6bf', '#c3dab8'],
    straw: ['#e6d3a3', '#d8c28c'],
    dome: ['#8fb4dd', '#b9d1ec'],
    orange: '#f2a65a',
  },
};

const inner = ({ x, y, w, h }) => ({ x, y, w: w - MARGIN * 2, h: h - MARGIN * 2 });

function addHouse(lot, kit) {
  const { random } = kit;
  const isWide = random() < 0.5;
  const [w, h] = isWide ? [HOUSE.long, HOUSE.short] : [HOUSE.short, HOUSE.long];
  const room = inner(lot);
  if (w + 28 > room.w || h + 28 > room.h) return false;
  const house = {
    kind: 'house',
    x: lot.x + (random() - 0.5) * (room.w - w - 28),
    y: lot.y + (random() - 0.5) * (room.h - h - 28),
    w,
    h,
    color: random(),
  };
  addGarden(room, kit);
  kit.place(house);
  kit.connect(house);
  return true;
}

/** Campo de verduras y, a veces, una barraca al lado. */
function addField(lot, kit) {
  const { random } = kit;
  const room = inner(lot);
  const hasBarraca = room.w > 300 && room.h > 230 && random() < 0.6;
  const width = hasBarraca ? room.w - 150 : room.w;
  kit.ground({
    kind: 'field', x: lot.x - (room.w - width) / 2, y: lot.y - 7, w: width, h: room.h - 14, color: random(),
  });
  if (!hasBarraca) return;
  const barraca = { kind: 'barraca', x: lot.x + room.w / 2 - 62, y: lot.y + (random() - 0.5) * (room.h - 200), w: 104, h: 180, color: 0 };
  kit.place(barraca);
  kit.connect(barraca);
}

function addOrangeGrove(lot, kit) {
  const room = inner(lot);
  kit.ground({ kind: 'field', ...room, y: lot.y - 7, h: room.h - 14, color: 0, isBare: true });
  const fit = (size) => Math.floor((size - 60) / TREE_GAP);
  const [columns, rows] = [fit(room.w), fit(room.h - 14)];
  for (let i = 0; i <= columns; i++) {
    for (let j = 0; j <= rows; j++) {
      kit.plant({
        kind: 'orangeTree',
        x: lot.x + (i - columns / 2) * TREE_GAP,
        y: lot.y - 7 + (j - rows / 2) * TREE_GAP,
        radius: 22 + kit.random() * 3,
        color: kit.random(),
      });
    }
  }
}

function addPark(lot, kit) {
  const { random, pick } = kit;
  addGarden(inner(lot), kit);
  const feature = {
    kind: pick(['bed', 'pond', 'pergola']),
    x: lot.x + (random() - 0.5) * lot.w * 0.3,
    y: lot.y + (random() - 0.5) * lot.h * 0.3,
    w: 74,
    h: 52,
    color: random(),
  };
  kit.place(feature);
  addStones(feature, kit);
}

function addHemisferic(lot, kit) {
  const room = inner(lot);
  if (room.w < 200 || room.h < 160) return false;
  const pool = { x: lot.x, y: lot.y, w: room.w, h: Math.min(room.h, 250) };
  kit.place({ kind: 'pool', ...pool, color: 0 });
  kit.place({ kind: 'hemisferic', ...pool, w: pool.w * 0.8, h: pool.h * 0.62, color: 0 });
  for (const side of [-1, 1]) {
    for (let at = -1; at <= 1; at++) {
      const y = lot.y + side * (pool.h / 2 + 34);
      kit.plant({ kind: 'palm', x: lot.x + at * 105, y, radius: 25, color: kit.random() });
    }
  }
  return true;
}

function addChurch(lot, kit) {
  const room = inner(lot);
  if (room.w < 280 || room.h < 200) return false;
  addGarden(room, kit);
  const church = { kind: 'church', x: lot.x, y: lot.y, w: 230, h: 130, color: 0 };
  kit.place(church);
  kit.connect(church);
  return true;
}

export const valencia = {
  street: { cell: 400, gap: 70, width: 24, access: 15, chance: 0.6 },
  colors,
  showcaseSeed: 2,
  levelGround: 'lawn',
  walls: ['hedge', 'lawn'],
  landmarks: [addHemisferic, addChurch],
  fillLot(lot, kit) {
    const value = kit.random();
    if (value < 0.3 && addHouse(lot, kit)) return;
    if (value < 0.55) addField(lot, kit);
    else if (value < 0.8) addOrangeGrove(lot, kit);
    else addPark(lot, kit);
  },
  scatter: {
    cell: 150,
    chance: 0.2,
    make: (random) =>
      random() < 0.5
        ? { kind: 'palm', radius: 30 + random() * 5, color: random() }
        : { kind: 'tree', radius: 32 + random() * 6, color: random() },
  },
};
