/* Formas de llenar una parcela que pueden usar varias ciudades. Reciben el hueco que hay dentro, sin
   contar las aceras: { x, y, w, h }, con x e y en el centro. */
import { addGarden } from './gardens.js';

const HOUSE = { long: 280, short: 180 };
const TREE_GAP = 62;

/** Casa con jardín y camino hasta la calle. Devuelve false si no cabe. */
export function addHouse(room, kit) {
  const { random } = kit;
  const isWide = random() < 0.5;
  const [w, h] = isWide ? [HOUSE.long, HOUSE.short] : [HOUSE.short, HOUSE.long];
  if (w + 28 > room.w || h + 28 > room.h) return false;
  const house = {
    kind: 'house',
    x: room.x + (random() - 0.5) * (room.w - w - 28),
    y: room.y + (random() - 0.5) * (room.h - h - 28),
    w,
    h,
    color: random(),
  };
  addGarden(room, kit);
  kit.place(house);
  kit.connect(house);
  return true;
}

/** Hileras de naranjos sobre tierra, con una acequia. */
export function addOrangeGrove(room, kit) {
  kit.ground({ kind: 'field', ...room, y: room.y - 7, h: room.h - 14, color: 0, isBare: true });
  const fit = (size) => Math.floor((size - 60) / TREE_GAP);
  const [columns, rows] = [fit(room.w), fit(room.h - 14)];
  for (let i = 0; i <= columns; i++) {
    for (let j = 0; j <= rows; j++) {
      kit.plant({
        kind: 'orangeTree',
        x: room.x + (i - columns / 2) * TREE_GAP,
        y: room.y - 7 + (j - rows / 2) * TREE_GAP,
        radius: 22 + kit.random() * 3,
        color: kit.random(),
      });
    }
  }
}
